import { Injectable, computed, inject } from '@angular/core';

import { term } from '../data/terms';
import { stepTitle } from '../data/listing-quality';
import { MockStore } from '../data/mock-store';
import { emptyProperty } from '../data/seed.data';
import type { ImportedDetails } from '../data/imported-details';
import { newId } from '../ids';
import type {
  DescriptionDraft,
  ListingChoice,
  PendingEdit,
  Property,
  PropertyKind,
  PropertyType,
  ReviewComment,
  StepId,
} from '../models';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';
import { ActivityService } from './activity.service';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

@Injectable({ providedIn: 'root' })
export class PropertiesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);

  private readonly settings = inject(SettingsService);

  readonly all = this.store.select('properties');

  /** Listings of vendors that have not been removed. */
  readonly open = computed(() => {
    const removed = new Set(
      this.store
        .select('vendors')()
        .filter((v) => v.status === 'removed')
        .map((v) => v.id),
    );
    return this.all().filter((p) => !removed.has(p.vendorId));
  });

  /** New listings and edits that need a decision, oldest first. */
  readonly waiting = computed(() => {
    const since = (p: Property) => p.pendingEdit?.submittedAt ?? p.submittedAt ?? '';
    return this.open()
      .filter((p) => p.status === 'in-review' || (p.status === 'live' && p.pendingEdit))
      .sort((a, b) => since(a).localeCompare(since(b)));
  });

  byId(id: string): Property | undefined {
    return this.all().find((p) => p.id === id);
  }

  create({
    details,
    ...choice
  }: {
    type: PropertyType;
    kind: PropertyKind;
    listingChoice: ListingChoice | null;
    externalLink: string;
    /** Details read from another site. The partner still checks and saves each step. */
    details?: ImportedDetails;
  }): string {
    const id = newId('p');
    const account = this.session.account()!;
    const base = emptyProperty(id);
    const property: Property = {
      ...base,
      ...choice,
      ...details,
      vendorId: this.session.vendorForNew()?.id ?? '',
      basic: { ...base.basic, ...details?.basic, email: account.email, emailVerified: true },
      policies: {
        ...base.policies,
        cancellation: this.settings.firstPolicy(),
        ...(choice.kind === 'hall' || choice.kind === 'seminar' ? { opens: '08:00' } : {}),
        ...(choice.kind === 'cinema' ? { opens: '09:00', closes: '00:00' } : {}),
        ...(choice.kind === 'stadium' ? { opens: '09:00', closes: '23:00' } : {}),
        ...details?.policies,
      },
    };
    this.store.update('properties', (list) => [...list, property]);
    this.store.update('members', (list) => [
      ...list,
      {
        id: newId('m'),
        propertyId: id,
        name: account.name,
        email: account.email,
        role: 'owner',
        status: 'active',
      },
    ]);
    this.session.openProperty(id);
    this.log(id, $localize`Started a new ${term(choice.type).toLowerCase()}:type: listing`);
    return id;
  }

  /**
   * Saves one listing step. On a live listing, a new name, address or set of photos
   * waits for staff while everything else changes at once.
   * Returns true when part of the change was sent for review.
   */
  saveStep(id: string, step: StepId, patch: Partial<Property>): boolean {
    let sentForReview = false;
    this.change(id, (p) => {
      const savedSteps = p.savedSteps.includes(step) ? p.savedSteps : [...p.savedSteps, step];
      if (p.status !== 'live') return { ...p, ...patch, savedSteps };

      const { name, location, photos, ...rest } = patch;
      const pending: PendingEdit = { ...(p.pendingEdit ?? { submittedAt: '' }) };
      const hold = <K extends 'name' | 'location' | 'photos'>(
        key: K,
        value: Property[K] | undefined,
      ) => {
        if (value === undefined) return;
        if (same(value, p[key])) delete pending[key];
        else if (!same(value, pending[key])) {
          Object.assign(pending, { [key]: value });
          sentForReview = true;
        }
      };
      hold('name', name);
      hold('location', location);
      hold('photos', photos);
      if (sentForReview) pending.submittedAt = new Date().toISOString();
      const waiting = pending.name !== undefined || !!pending.location || !!pending.photos;
      return { ...p, ...rest, savedSteps, pendingEdit: waiting ? pending : null };
    });
    this.log(
      id,
      sentForReview
        ? $localize`Sent an edit of {name} for review`
        : $localize`Saved ${stepTitle(step, this.byId(id)!.kind)}:kind: for {name}`,
    );
    return sentForReview;
  }

  submit(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Sent for review`),
      status: 'in-review',
      comments: [],
      submittedAt: new Date().toISOString(),
    }));
    this.log(id, $localize`Sent {name} for review`);
  }

  /** Lets a partner take a listing back to edit it before staff have answered. */
  withdraw(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Taken back for editing`),
      status: 'draft',
    }));
    this.log(id, $localize`Took {name} back for editing`);
  }

  approve(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Approved by ${this.me()}:me:`),
      status: 'live',
      comments: [],
    }));
    this.log(id, $localize`Approved {name}`);
  }

  requestChanges(id: string, comments: ReviewComment[]): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Changes requested by ${this.me()}:me:`),
      status: 'changes-requested',
      comments,
    }));
    this.log(id, $localize`Asked for changes to {name}`);
  }

  suspend(id: string, reason: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Suspended by ${this.me()}:me:: ${reason}:reason:`),
      status: 'suspended',
    }));
    this.log(id, $localize`Suspended {name}: ${reason}:reason:`);
  }

  reinstate(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, $localize`Put back live by ${this.me()}:me:`),
      status: 'live',
      heldWithVendor: false,
    }));
    this.log(id, $localize`Put {name} back live`);
  }

  decideEdit(id: string, approved: boolean): void {
    this.change(id, (p) => {
      if (!p.pendingEdit) return p;
      const { submittedAt: _submittedAt, ...edit } = p.pendingEdit;
      const next = this.withEvent(
        p,
        $localize`Listing edit ${approved ? $localize`approved` : $localize`turned down`}:word: by ${this.me()}:me:`,
      );
      return { ...next, ...(approved ? edit : {}), pendingEdit: null };
    });
    this.log(
      id,
      $localize`${approved ? $localize`Approved` : $localize`Turned down`}:word: an edit of {name}`,
    );
  }

  logDocumentView(id: string): void {
    this.change(id, (p) => ({
      ...p,
      documentViews: [{ at: new Date().toISOString(), by: this.me() }, ...p.documentViews],
    }));
    this.log(id, $localize`Opened the documents of {name}`);
  }

  /** Keeps a suggested description apart from the one guests see. Null discards it. */
  setDescriptionDraft(id: string, descriptionDraft: DescriptionDraft | null): void {
    this.change(id, (p) => ({ ...p, descriptionDraft }));
  }

  setAcceptFirst(id: string, acceptFirst: boolean): void {
    this.change(id, (p) => ({ ...p, acceptFirst }));
  }

  setWelcomeNote(id: string, welcomeNote: string): void {
    this.change(id, (p) => ({ ...p, welcomeNote }));
  }

  private log(id: string, text: string): void {
    this.activity.logFor(id, 'listings', text);
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private withEvent(p: Property, text: string): Property {
    return { ...p, events: [...p.events, { at: new Date().toISOString(), text }] };
  }

  private change(id: string, fn: (p: Property) => Property): void {
    this.store.update('properties', (list) => list.map((p) => (p.id === id ? fn(p) : p)));
  }
}
