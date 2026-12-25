import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { SupportTicket, TicketStatus } from '../models';
import { ActivityService } from './activity.service';
import { NotificationsService } from './notifications.service';
import { SessionService } from './session.service';

export const TICKET_LABELS: Record<TicketStatus, { label: string; tone: string }> = {
  open: { label: $localize`Open`, tone: 'tag--wait' },
  'in-progress': { label: $localize`In progress`, tone: 'tag--info' },
  resolved: { label: $localize`Resolved`, tone: 'tag--good' },
};

export type NewTicket = Pick<SupportTicket, 'guestId' | 'bookingId' | 'topic' | 'title'> & {
  text: string;
};

/** Questions from guests, from the first message to the answer. */
@Injectable({ providedIn: 'root' })
export class SupportService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly notices = inject(NotificationsService);

  readonly all = this.store.select('tickets');
  /** Open and in progress. The one that has waited longest is first. */
  readonly active = computed(() =>
    this.all()
      .filter((t) => t.status !== 'resolved')
      .sort((a, b) => a.openedAt.localeCompare(b.openedAt)),
  );
  /** The guest wrote last, so someone has to answer. */
  readonly toAnswer = computed(() => this.active().filter((t) => this.waits(t)));

  byId(id: string): SupportTicket | undefined {
    return this.all().find((t) => t.id === id);
  }

  ofGuest(guestId: string): SupportTicket[] {
    return this.all()
      .filter((t) => t.guestId === guestId)
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }

  waits(t: SupportTicket): boolean {
    return t.status !== 'resolved' && t.messages.at(-1)?.from === 'guest';
  }

  guestName(t: SupportTicket): string {
    return (
      this.store
        .select('guests')()
        .find((g) => g.id === t.guestId)?.name ?? $localize`Unknown guest`
    );
  }

  ownerName(t: SupportTicket): string | null {
    return (
      this.store
        .select('users')()
        .find((u) => u.email === t.owner)?.name ?? null
    );
  }

  /** Records a question that came in by phone or email. Returns its id. */
  create(n: NewTicket): string {
    const highest = Math.max(1000, ...this.all().map((t) => Number(t.code.slice(1))));
    const at = new Date().toISOString();
    const ticket: SupportTicket = {
      id: newId('t'),
      code: `T${highest + 1}`,
      guestId: n.guestId,
      bookingId: n.bookingId,
      topic: n.topic,
      title: n.title.trim(),
      status: 'open',
      openedAt: at,
      owner: null,
      messages: [],
      notes: [],
    };
    ticket.messages.push({ at, from: 'guest', by: this.guestName(ticket), text: n.text.trim() });
    this.store.update('tickets', (list) => [...list, ticket]);
    this.activity.log(
      'support',
      $localize`Opened ticket ${ticket.code}:code:: ${ticket.title}:title:`,
    );
    return ticket.id;
  }

  /** The person signed in looks after it from now on. */
  take(id: string): void {
    this.change(id, (t) => ({
      ...t,
      owner: this.session.account()!.email,
      status: t.status === 'open' ? 'in-progress' : t.status,
    }));
  }

  /** Answers the guest. An open ticket is then in progress, and belongs to the person who wrote. */
  reply(id: string, text: string): void {
    const ticket = this.byId(id);
    if (!ticket || ticket.status === 'resolved' || !text.trim()) return;
    this.change(id, (t) => ({
      ...t,
      status: 'in-progress',
      owner: t.owner ?? this.session.account()!.email,
      messages: [
        ...t.messages,
        { at: new Date().toISOString(), from: 'us', by: this.me(), text: text.trim() },
      ],
    }));
    this.notices.send('ticket-answered', ticket.guestId, { code: ticket.code });
    this.activity.log('support', $localize`Answered ticket ${ticket.code}:code:`);
  }

  note(id: string, text: string): void {
    this.change(id, (t) => ({
      ...t,
      notes: [...t.notes, { at: new Date().toISOString(), by: this.me(), text: text.trim() }],
    }));
  }

  resolve(id: string): void {
    this.change(id, (t) => ({
      ...t,
      status: 'resolved',
      owner: t.owner ?? this.session.account()!.email,
    }));
    this.activity.log('support', $localize`Resolved ticket ${this.byId(id)?.code}:code:`);
  }

  reopen(id: string): void {
    this.change(id, (t) => ({ ...t, status: 'in-progress' }));
    this.activity.log('support', $localize`Opened ticket ${this.byId(id)?.code}:code: again`);
  }

  /** Demo only: the guest writes in the app. A resolved ticket opens again. */
  guestWrites(id: string, text: string): void {
    this.change(id, (t) => ({
      ...t,
      status: t.status === 'resolved' ? 'open' : t.status,
      messages: [
        ...t.messages,
        { at: new Date().toISOString(), from: 'guest', by: this.guestName(t), text },
      ],
    }));
  }

  private me(): string {
    return this.session.account()?.name ?? $localize`Unknown`;
  }

  private change(id: string, fn: (t: SupportTicket) => SupportTicket): void {
    this.store.update('tickets', (list) => list.map((t) => (t.id === id ? fn(t) : t)));
  }
}
