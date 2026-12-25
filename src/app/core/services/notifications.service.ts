import { Injectable, inject } from '@angular/core';

import { bookingWhenInEnglish } from '../../ui/booking-text';
import {
  CHANNELS,
  NOTICE_EVENTS,
  type Placeholder,
  fillIn,
  noticeProblem,
} from '../data/guest-notices';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Booking, NoticeEventId, NoticeRule } from '../models';
import { ActivityService } from './activity.service';

/** The oldest messages go first, so the list never fills the browser's storage. */
const KEEP = 300;

/** What guests are told, and how. The demo lists each message and sends nothing. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);

  readonly rules = this.store.select('noticeRules');
  /** Newest first. */
  readonly sent = this.store.select('sentNotices');

  save(rule: NoticeRule): string | null {
    const problem = noticeProblem(rule);
    if (problem) return problem;
    const next = { ...rule, title: rule.title.trim(), text: rule.text.trim() };
    this.store.update('noticeRules', (list) => list.map((r) => (r.id === rule.id ? next : r)));
    this.activity.log(
      'notifications',
      $localize`Changed the guest message “${NOTICE_EVENTS[rule.id].name}:name:”`,
    );
    return null;
  }

  send(
    event: NoticeEventId,
    guestId: string,
    words: Partial<Record<Placeholder, string>> = {},
  ): void {
    const rule = this.rules().find((r) => r.id === event)!;
    const channels = CHANNELS.map((c) => c.id).filter((c) => rule.channels[c]);
    const guest = this.store
      .select('guests')()
      .find((g) => g.id === guestId);
    if (!channels.length || !guest || guest.deletedAt) return;
    const all = { guest: guest.name, ...words };
    this.store.update('sentNotices', (list) =>
      [
        {
          id: newId('n'),
          event,
          guestId,
          channels,
          title: fillIn(rule.title, all),
          text: fillIn(rule.text, all),
          at: new Date().toISOString(),
        },
        ...list,
      ].slice(0, KEEP),
    );
  }

  /** The same, with the words of one booking filled in. */
  sendFor(
    event: NoticeEventId,
    b: Booking,
    words: Partial<Record<Placeholder, string>> = {},
  ): void {
    const property = this.store
      .select('properties')()
      .find((p) => p.id === b.propertyId);
    this.send(event, b.guestId, {
      property: property?.name ?? 'The property',
      code: b.code,
      visit: bookingWhenInEnglish(b),
      ...words,
    });
  }
}
