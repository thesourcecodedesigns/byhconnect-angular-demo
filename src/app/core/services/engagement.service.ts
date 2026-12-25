import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { shownRating } from '../data/ratings';
import { newId } from '../ids';
import type { Promotion } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

/** Messages, promotions and reviews of the property that is open now. */
@Injectable({ providedIn: 'root' })
export class EngagementService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly allConversations = this.store.select('conversations');
  private readonly allPromotions = this.store.select('promotions');
  private readonly allReviews = this.store.select('reviews');

  readonly conversations = computed(() => {
    const id = this.session.property()?.id;
    const last = (c: { messages: { at: string }[] }) => c.messages.at(-1)?.at ?? '';
    return this.allConversations()
      .filter((c) => c.propertyId === id)
      .sort((a, b) => last(b).localeCompare(last(a)));
  });
  readonly unread = computed(() => this.conversations().reduce((sum, c) => sum + c.unread, 0));

  readonly promotions = computed(() => {
    const id = this.session.property()?.id;
    return this.allPromotions().filter((p) => p.propertyId === id);
  });

  readonly reviews = computed(() => {
    const id = this.session.property()?.id;
    return this.allReviews()
      .filter((r) => r.propertyId === id)
      .sort((a, b) => b.date.localeCompare(a.date));
  });

  markRead(conversationId: string): void {
    this.store.update('conversations', (list) =>
      list.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c)),
    );
  }

  reply(conversationId: string, text: string): void {
    this.store.update('conversations', (list) =>
      list.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              messages: [
                ...c.messages,
                { id: newId('msg'), from: 'partner', text, at: new Date().toISOString() },
              ],
            }
          : c,
      ),
    );
  }

  /** Opens the chat for a booking, starting one with the welcome note when there is none. */
  conversationFor(bookingId: string, guestName: string): string {
    const existing = this.conversations().find((c) => c.bookingId === bookingId);
    if (existing) return existing.id;
    const property = this.session.property()!;
    const id = newId('c');
    this.store.update('conversations', (list) => [
      ...list,
      {
        id,
        propertyId: property.id,
        bookingId,
        guestName,
        unread: 0,
        messages: [
          {
            id: newId('msg'),
            from: 'partner',
            text: property.welcomeNote,
            at: new Date().toISOString(),
          },
        ],
      },
    ]);
    return id;
  }

  addPromotion(p: Omit<Promotion, 'id' | 'propertyId' | 'paused' | 'bookings'>): void {
    const propertyId = this.session.property()!.id;
    this.store.update('promotions', (list) => [
      { ...p, id: newId('pr'), propertyId, paused: false, bookings: 0 },
      ...list,
    ]);
    this.log(`Added the promotion “${p.name}” at {name}`);
  }

  togglePromotion(id: string): void {
    const p = this.promotions().find((x) => x.id === id)!;
    this.log(`${p.paused ? 'Resumed' : 'Paused'} the promotion “${p.name}” at {name}`);
    this.store.update('promotions', (list) =>
      list.map((p) => (p.id === id ? { ...p, paused: !p.paused } : p)),
    );
  }

  removePromotion(id: string): void {
    const p = this.promotions().find((x) => x.id === id)!;
    this.log(`Removed the promotion “${p.name}” at {name}`);
    this.store.update('promotions', (list) => list.filter((p) => p.id !== id));
  }

  /** What guests see, without the reviews that Book Your Hour has hidden. */
  readonly rating = computed(() => {
    const p = this.session.property();
    return p ? shownRating(p, this.allReviews()) : { rating: null, count: 0 };
  });

  /** A review takes one reply, which cannot be changed afterwards. */
  replyToReview(id: string, text: string): void {
    this.log('Replied to a review of {name}');
    this.store.update('reviews', (list) =>
      list.map((r) =>
        r.id === id && !r.reply && !r.hidden
          ? { ...r, reply: { text, at: new Date().toISOString() } }
          : r,
      ),
    );
  }

  /** Asks Book Your Hour to check a review. Each review can be reported once. */
  reportReview(id: string, reason: string): void {
    const by = this.session.account()?.name ?? 'Unknown';
    this.store.update('reviews', (list) =>
      list.map((r) =>
        r.id === id && !r.report && !r.hidden
          ? { ...r, report: { at: new Date().toISOString(), by, reason, keptAt: null } }
          : r,
      ),
    );
    this.log(`Reported a review of {name}: ${reason}`);
  }

  private log(text: string): void {
    this.activity.logFor(this.session.property()!.id, 'selling', text);
  }
}
