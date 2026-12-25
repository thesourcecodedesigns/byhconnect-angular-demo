import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import type { Property, Review } from '../models';
import { term } from '../data/terms';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

/** A low rating is never a reason, so it is not on this list. */
export const HIDE_REASONS = [
  term('Abusive or hateful language'),
  term('Fake or paid for'),
  term('Spam or advertising'),
  term('Shares private details'),
  term('Not about this property'),
];

export interface ReviewRow {
  review: Review;
  property: Property;
}

/** Reviews of every property, for Book Your Hour. */
@Injectable({ providedIn: 'root' })
export class ReviewsService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly session = inject(SessionService);

  /** Newest first. */
  readonly all = computed<ReviewRow[]>(() => {
    const properties = new Map(
      this.store
        .select('properties')()
        .map((p) => [p.id, p]),
    );
    return this.store
      .select('reviews')()
      .flatMap((review) => {
        const property = properties.get(review.propertyId);
        return property ? [{ review, property }] : [];
      })
      .sort((a, b) => b.review.date.localeCompare(a.review.date));
  });
  /** Reported by a vendor and still waiting for a decision. The oldest report first. */
  readonly reported = computed(() =>
    this.all()
      .filter(({ review: r }) => r.report && !r.report.keptAt && !r.hidden)
      .sort((a, b) => a.review.report!.at.localeCompare(b.review.report!.at)),
  );

  hide(id: string, reason: string): void {
    const by = this.session.account()?.name ?? $localize`Unknown`;
    this.change(
      id,
      $localize`Hid`,
      { hidden: { at: new Date().toISOString(), by, reason } },
      reason,
    );
  }

  /** Puts a hidden review back. It counts as checked, so an old report does not return. */
  restore(id: string): void {
    this.change(id, $localize`Put back`, { hidden: null, ...this.checked(id) });
  }

  /** The review breaks no rule, so it stays and the report is closed. */
  keep(id: string): void {
    this.change(id, $localize`Kept`, this.checked(id));
  }

  private checked(id: string): Partial<Review> {
    const report = this.all().find((r) => r.review.id === id)?.review.report;
    return report ? { report: { ...report, keptAt: new Date().toISOString() } } : {};
  }

  private change(id: string, verb: string, patch: Partial<Review>, reason = ''): void {
    const row = this.all().find((r) => r.review.id === id);
    if (!row) return;
    this.store.update('reviews', (list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    this.activity.logFor(
      row.property.id,
      'reviews',
      $localize`${verb}:verb: the review by ${row.review.guestName}:guestName: of {name}${reason ? `: ${reason}` : ''}:word:`,
    );
  }
}
