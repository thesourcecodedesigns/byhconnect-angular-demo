import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';

import { countOf } from '../../core/data/app-settings';
import { isSeated } from '../../core/data/reference.data';
import { billOf } from '../../core/data/bill';
import { today } from '../../core/dates';
import type { Booking, BookingKind } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { BookingWhenPipe, KIND_TEXT } from '../../ui/booking-text';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';

type BillFilter = 'pending' | 'paid';
type Filter = 'reply' | 'changed' | 'upcoming' | 'now' | 'past' | 'cancelled';

@Component({
  selector: 'app-bookings-page',
  imports: [
    BookingWhenPipe,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './bookings.page.html',
  styles: `
    .extra {
      margin-left: 0.375rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    wantsToStay: $localize`Wants to stay longer`,
    payingToStay: $localize`Longer visit not paid yet`,
    dates: $localize`Dates`,
    dateAndTime: $localize`Date and time`,
    guest: $localize`guest`,
    guests: $localize`guests`,
    noBookingMatches: (search: unknown) => $localize`No booking matches “${search}:search:”.`,
    noBookingsHere: $localize`No bookings here.`,
  };

  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingsService);
  private readonly properties = inject(PropertiesService);
  private readonly toast = inject(ToastService);

  protected readonly isStay = computed(() => this.session.property()?.kind === 'stay');
  protected readonly search = signal('');
  private readonly chosen = signal<Filter | null>(null);
  private readonly limit = signal(25);

  /** Halls take space bookings and ticket orders. Null shows both. */
  protected readonly only = linkedSignal<string | undefined, BookingKind | null>({
    source: () => this.session.property()?.id,
    computation: () => null,
  });
  /** Paid or pending bills only. Null shows both. */
  protected readonly bill = linkedSignal<string | undefined, BillFilter | null>({
    source: () => this.session.property()?.id,
    computation: () => null,
  });
  protected readonly billFilters: { id: BillFilter | null; label: string }[] = [
    { id: null, label: $localize`All bills` },
    { id: 'pending', label: $localize`Pending` },
    { id: 'paid', label: $localize`Paid` },
  ];
  protected readonly hallKinds: { id: BookingKind | null; label: string }[] = [
    { id: null, label: $localize`Spaces and tickets` },
    { id: 'space', label: $localize`Spaces` },
    { id: 'ticket', label: $localize`Tickets` },
  ];
  private readonly settings = inject(SettingsService);
  protected readonly words = computed(() => {
    const kind = this.session.property()?.kind;
    if (kind === 'hall')
      return this.only()
        ? KIND_TEXT[this.only()!]
        : { unit: $localize`Space or seats`, amount: $localize`Total` };
    if (isSeated(kind)) return KIND_TEXT.ticket;
    return KIND_TEXT[kind === 'restaurant' ? 'table' : 'stay'];
  });
  private readonly mine = computed(() =>
    this.service
      .mine()
      .filter(
        (b) =>
          (!this.only() || b.kind === this.only()) &&
          (!this.bill() || billOf(b).state === this.bill()),
      ),
  );

  private readonly byFilter = computed<Record<Filter, Booking[]>>(() => {
    const day = today();
    const all = this.mine();
    return {
      reply: all.filter((b) => b.status === 'awaiting'),
      changed: all.filter((b) => (b.replaces || b.extend) && b.end >= day),
      now: all.filter((b) => b.status === 'checked-in'),
      upcoming: all.filter(
        (b) => ['confirmed', 'awaiting-payment'].includes(b.status) && b.end >= day,
      ),
      past: all
        .filter(
          (b) =>
            ['completed', 'no-show'].includes(b.status) ||
            (b.status === 'confirmed' && b.end < day),
        )
        .reverse(),
      cancelled: all
        .filter((b) => ['cancelled', 'declined', 'expired'].includes(b.status))
        .reverse(),
    };
  });

  protected readonly filters = computed(() =>
    (
      [
        ['reply', $localize`Needs a reply`],
        ['upcoming', $localize`Upcoming`],
        ['now', this.nowLabel()],
        ['past', $localize`Past`],
        ['changed', $localize`Changed by guests`],
        ['cancelled', $localize`Cancelled`],
      ] as [Filter, string][]
    )
      .map(([id, label]) => ({ id, label, count: this.byFilter()[id].length }))
      .filter(
        (f) =>
          f.count ||
          !['reply', 'changed'].includes(f.id) ||
          (f.id === 'reply' && this.session.property()?.acceptFirst),
      ),
  );

  protected readonly acceptTime = computed(() =>
    countOf(this.settings.all().acceptHours, $localize`hour`),
  );
  protected readonly filter = computed<Filter>(
    () => this.chosen() ?? (this.byFilter().reply.length ? 'reply' : 'upcoming'),
  );

  private nowLabel(): string {
    const kind = this.session.property()?.kind ?? 'stay';
    return {
      stay: $localize`Staying now`,
      restaurant: $localize`Seated now`,
      hall: $localize`Here now`,
      cinema: $localize`Admitted`,
      seminar: $localize`Admitted`,
      stadium: $localize`Admitted`,
    }[kind];
  }

  private readonly found = computed(() => {
    const text = this.search().trim().toLowerCase();
    if (!text) return this.byFilter()[this.filter()];
    return this.mine().filter((b) =>
      [b.guestName, b.code, b.guestPhone].some((v) => v.toLowerCase().includes(text)),
    );
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));
  protected readonly hidden = computed(() => this.found().length - this.rows().length);

  protected choose(f: Filter): void {
    this.chosen.set(f);
    this.search.set('');
    this.limit.set(25);
  }

  protected showMore(): void {
    this.limit.update((n) => n + 25);
  }

  protected pending(b: Booking): string {
    const { pending, state } = billOf(b);
    if (state === 'pending')
      return pending === null
        ? $localize`Food bill pending`
        : $localize`${inr(pending)}:amount: pending`;
    return { paid: $localize`Paid`, refunded: $localize`Refunded`, none: '' }[state];
  }

  protected unit(b: Booking): string {
    return this.service.unitName(b);
  }

  protected setAcceptFirst(on: boolean): void {
    this.properties.setAcceptFirst(this.session.property()!.id, on);
    this.toast.show(
      on
        ? $localize`New bookings now wait for you to accept them`
        : $localize`New bookings now confirm at once`,
    );
  }
}
