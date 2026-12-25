import { Injectable, inject } from '@angular/core';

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

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

@Injectable({ providedIn: 'root' })
export class PropertiesService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);

  readonly all = this.store.select('properties');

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
      basic: { ...base.basic, ...details?.basic, email: account.email, emailVerified: true },
      policies: {
        ...base.policies,
        ...(choice.kind === 'hall' ? { opens: '08:00' } : {}),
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
    return sentForReview;
  }

  submit(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, 'Sent for review'),
      status: 'in-review',
      comments: [],
      submittedAt: new Date().toISOString(),
    }));
  }

  /** Lets a partner take a listing back to edit it before staff have answered. */
  withdraw(id: string): void {
    this.change(id, (p) => ({ ...this.withEvent(p, 'Taken back for editing'), status: 'draft' }));
  }

  approve(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, `Approved by ${this.me()}`),
      status: 'live',
      comments: [],
    }));
  }

  requestChanges(id: string, comments: ReviewComment[]): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, `Changes requested by ${this.me()}`),
      status: 'changes-requested',
      comments,
    }));
  }

  suspend(id: string, reason: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, `Suspended by ${this.me()}: ${reason}`),
      status: 'suspended',
    }));
  }

  reinstate(id: string): void {
    this.change(id, (p) => ({
      ...this.withEvent(p, `Put back live by ${this.me()}`),
      status: 'live',
    }));
  }

  decideEdit(id: string, approved: boolean): void {
    this.change(id, (p) => {
      if (!p.pendingEdit) return p;
      const { submittedAt: _submittedAt, ...edit } = p.pendingEdit;
      const next = this.withEvent(
        p,
        `Listing edit ${approved ? 'approved' : 'turned down'} by ${this.me()}`,
      );
      return { ...next, ...(approved ? edit : {}), pendingEdit: null };
    });
  }

  logDocumentView(id: string): void {
    this.change(id, (p) => ({
      ...p,
      documentViews: [{ at: new Date().toISOString(), by: this.me() }, ...p.documentViews],
    }));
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

  private me(): string {
    return this.session.account()?.name ?? 'Unknown';
  }

  private withEvent(p: Property, text: string): Property {
    return { ...p, events: [...p.events, { at: new Date().toISOString(), text }] };
  }

  private change(id: string, fn: (p: Property) => Property): void {
    this.store.update('properties', (list) => list.map((p) => (p.id === id ? fn(p) : p)));
  }
}
