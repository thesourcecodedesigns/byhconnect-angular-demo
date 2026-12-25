import { Injectable, computed, inject } from '@angular/core';

import { type LayoutProblem, allUnits, checkLayout } from '../data/layout-checks';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import { today } from '../dates';
import type { BookingView, Layout, UnitClosure, ViewOptions } from '../models';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class BookingViewService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly views = this.store.select('views');
  private readonly bookings = this.store.select('bookings');

  readonly current = computed(() => this.forProperty(this.session.property()?.id ?? ''));

  forProperty(propertyId: string): BookingView | null {
    return this.views().find((v) => v.propertyId === propertyId) ?? null;
  }

  tableCount(propertyId: string): number {
    const view = this.forProperty(propertyId);
    return view ? allUnits(view.draft).length : 0;
  }

  create(propertyId: string, layout: Layout): void {
    const view: BookingView = {
      propertyId,
      options: {
        firstSlot: '12:00',
        lastSlot: '22:00',
        visitMinutes: 120,
        minParty: 1,
        maxParty: 8,
      },
      draft: layout,
      draftSavedAt: new Date().toISOString(),
      versions: [],
      closures: [],
    };
    this.store.update('views', (list) => [
      ...list.filter((v) => v.propertyId !== propertyId),
      view,
    ]);
  }

  saveDraft(propertyId: string, draft: Layout): void {
    this.change(propertyId, (v) => ({ ...v, draft, draftSavedAt: new Date().toISOString() }));
  }

  saveOptions(propertyId: string, options: ViewOptions): void {
    this.change(propertyId, (v) => ({ ...v, options }));
  }

  problems(view: BookingView, draft: Layout): LayoutProblem[] {
    const bookings = this.bookings().filter((b) => b.propertyId === view.propertyId);
    return checkLayout(draft, view.versions[0]?.layout ?? null, bookings, today());
  }

  /** Creates a new version. Earlier versions never change. */
  publish(propertyId: string): number {
    const number = (this.forProperty(propertyId)?.versions[0]?.number ?? 0) + 1;
    this.change(propertyId, (v) => ({
      ...v,
      versions: [
        {
          number,
          layout: structuredClone(v.draft),
          publishedAt: new Date().toISOString(),
          publishedBy: this.session.account()?.name ?? 'Unknown',
        },
        ...v.versions,
      ],
    }));
    return number;
  }

  close(propertyId: string, closure: Omit<UnitClosure, 'id'>): void {
    this.change(propertyId, (v) => ({
      ...v,
      closures: [...v.closures, { ...closure, id: newId('closure') }],
    }));
  }

  reopen(propertyId: string, closureId: string): void {
    this.change(propertyId, (v) => ({
      ...v,
      closures: v.closures.filter((c) => c.id !== closureId),
    }));
  }

  private change(propertyId: string, fn: (v: BookingView) => BookingView): void {
    this.store.update('views', (list) =>
      list.map((v) => (v.propertyId === propertyId ? fn(v) : v)),
    );
  }
}
