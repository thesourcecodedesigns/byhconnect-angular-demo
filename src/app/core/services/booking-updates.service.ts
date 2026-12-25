import { Injectable, inject } from '@angular/core';

import { inr } from '../../ui/inr.pipe';
import { isFeatureOn } from '../data/plans';
import { MockStore } from '../data/mock-store';
import { paidInApp, refundedInApp } from '../data/money-state';
import { newId } from '../ids';
import type { Booking, BookingStatus } from '../models';
import { NotificationsService } from './notifications.service';
import { RefundTracksService } from './refund-tracks.service';
import { TokensService } from './tokens.service';

const ENDED: BookingStatus[] = ['cancelled', 'declined', 'expired'];

/**
 * The one way to save bookings. Whatever follows from a change happens here, whoever made it:
 * the welcome note, tokens, the refund to follow and the message to the guest.
 */
@Injectable({ providedIn: 'root' })
export class BookingUpdatesService {
  private readonly store = inject(MockStore);
  private readonly bookings = this.store.select('bookings');
  private readonly notices = inject(NotificationsService);
  private readonly refunds = inject(RefundTracksService);
  private readonly tokens = inject(TokensService);

  save(change: (list: Booking[]) => Booking[]): void {
    const before = new Map(this.bookings().map((b) => [b.id, b]));
    this.store.update('bookings', change);
    for (const b of this.bookings()) {
      const old = before.get(b.id);
      if (old !== b) this.follow(old, b);
    }
  }

  private follow(old: Booking | undefined, b: Booking): void {
    const now = (status: BookingStatus) => b.status === status && old?.status !== status;

    if (!old) this.tokens.spend(b);
    if (ENDED.includes(b.status) && old && !ENDED.includes(old.status)) this.tokens.undo(b);

    const back = refundedInApp(b) - (old ? refundedInApp(old) : 0);
    if (back > 0) this.refunds.start(b, back, b.cancelled?.reason ?? $localize`Refund agreed`);

    if (now('confirmed')) {
      this.tokens.earn(b);
      this.welcome(b);
      this.notices.sendFor(b.replaces ? 'booking-changed' : 'booking-confirmed', b, {
        amount: inr(b.amount),
      });
    } else if (now('awaiting-payment'))
      this.notices.sendFor('request-accepted', b, { amount: inr(paidInApp(b)) });
    else if (now('declined') || now('expired')) this.notices.sendFor('request-closed', b);
    else if (now('cancelled') && !b.replacedBy) this.notices.sendFor('booking-cancelled', b);
    else if (now('completed') && old?.status === 'checked-in')
      this.notices.sendFor('visit-finished', b);
    else if (b.change && !old?.change) this.notices.sendFor('change-proposed', b);
    else if (old && !(old.extend && !b.extend) && this.moved(old, b))
      this.notices.sendFor('booking-changed', b);
  }

  private moved(a: Booking, b: Booking): boolean {
    return a.start !== b.start || a.end !== b.end || a.time !== b.time || a.guests !== b.guests;
  }

  /** The property's own note, as the first message of the chat or after what was written before. */
  private welcome(b: Booking): void {
    const property = this.store
      .select('properties')()
      .find((p) => p.id === b.propertyId);
    const vendor = this.store
      .select('vendors')()
      .find((v) => v.id === property?.vendorId);
    const text = property?.welcomeNote.trim();
    if (!text || (vendor && !isFeatureOn(vendor, this.store.select('plans')(), 'messages'))) return;
    const note = {
      id: newId('msg'),
      from: 'partner' as const,
      text,
      at: new Date().toISOString(),
    };
    this.store.update('conversations', (list) => {
      // A changed booking keeps its chat, which already has the note.
      const chat = list.find((c) => c.bookingId && [b.id, b.replaces].includes(c.bookingId));
      if (chat && b.replaces) return list.map((c) => (c === chat ? { ...c, bookingId: b.id } : c));
      return chat
        ? list.map((c) => (c === chat ? { ...c, messages: [...c.messages, note] } : c))
        : [
            ...list,
            {
              id: newId('c'),
              propertyId: b.propertyId,
              bookingId: b.id,
              guestName: b.guestName,
              unread: 0,
              messages: [note],
            },
          ];
    });
  }
}
