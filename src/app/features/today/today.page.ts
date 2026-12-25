import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { nightState } from '../../core/data/availability';
import { DOCUMENT_NAMES, expiryText } from '../../core/data/documents';
import { listingQuality, stepTitle } from '../../core/data/listing-quality';
import { MockStore } from '../../core/data/mock-store';
import { isSeated } from '../../core/data/reference.data';
import { today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { AnnouncementsService } from '../../core/services/announcements.service';
import { BookingViewService } from '../../core/services/booking-view.service';
import { BookingsService } from '../../core/services/bookings.service';
import { CalendarSyncService } from '../../core/services/calendar-sync.service';
import { DocumentsService } from '../../core/services/documents.service';
import { EngagementService } from '../../core/services/engagement.service';
import { EventsService } from '../../core/services/events.service';
import { GuestChangesService } from '../../core/services/guest-changes.service';
import { SessionService } from '../../core/services/session.service';
import { SpacesService } from '../../core/services/spaces.service';
import { ToastService } from '../../core/services/toast.service';
import { KIND_TEXT } from '../../ui/booking-text';
import type { IconName } from '../../ui/icons';
import { IconComponent } from '../../ui/icon.component';
import { CollectService } from '../bookings/collect.service';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';
import { TermPipe } from '../../ui/term.pipe';

interface Task {
  icon: IconName;
  text: string;
  link: string;
}

@Component({
  selector: 'app-today-page',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    IconComponent,
    NgTemplateOutlet,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './today.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TodayPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    guest: $localize`guest`,
    guests: $localize`guests`,
    yourNew: (type: unknown) => $localize`Your new ${type}:type:`,
    stillToDo: $localize`Still to do`,
    everythingIsFilledIn: $localize`Everything is filled in`,
    optional: $localize`, optional`,
    seeTheListing: $localize`See the listing`,
    continueTheListing: $localize`Continue the listing`,
    gates: $localize`gates`,
    doors: $localize`doors`,
    arrivingToday: $localize`Arriving today`,
    spacesToday: $localize`Spaces today`,
    tablesToday: $localize`Tables today`,
    finishAndCollect: $localize`Finish and collect`,
    freeTable: $localize`Free table`,
    noArrivalsToday: $localize`No arrivals today.`,
    noSpaceBookingsToday: $localize`No space bookings today.`,
    noTableBookingsToday: $localize`No table bookings today.`,
    takePaymentAndCheck: $localize`Take payment and check out`,
    checkOut: $localize`Check out`,
  };

  protected readonly session = inject(SessionService);
  private readonly store = inject(MockStore);
  private readonly bookings = inject(BookingsService);
  private readonly changes = inject(GuestChangesService);
  private readonly engagement = inject(EngagementService);
  private readonly views = inject(BookingViewService);
  private readonly events = inject(EventsService);
  private readonly spaces = inject(SpacesService);
  private readonly announcements = inject(AnnouncementsService);
  private readonly documents = inject(DocumentsService);
  private readonly calendars = inject(CalendarSyncService);
  private readonly collect = inject(CollectService);
  private readonly toast = inject(ToastService);

  /** Important notices stay at the top until this person reads them. */
  protected readonly important = computed(() =>
    this.announcements.unread().filter((a) => a.important),
  );

  protected readonly day = today();
  protected readonly property = this.session.property;
  protected readonly isStay = computed(() => this.property()?.kind === 'stay');
  protected readonly isHall = computed(() => this.property()?.kind === 'hall');
  protected readonly isSeated = computed(() => isSeated(this.property()?.kind));
  protected readonly showsToday = computed(() => {
    const kind = this.property()?.kind;
    return kind === 'seminar'
      ? $localize`Seminars today`
      : kind === 'stadium'
        ? $localize`Matches today`
        : $localize`Shows today`;
  });
  protected readonly takesBookings = computed(() =>
    ['live', 'suspended'].includes(this.property()?.status ?? ''),
  );
  protected readonly quality = computed(() => {
    const p = this.property();
    return p ? listingQuality(p, this.views.unitCount(p.id), this.views.unpriced(p.id)) : null;
  });
  protected readonly stepTitle = stepTitle;

  private readonly active = computed(() =>
    this.bookings
      .mine()
      .filter((b) => ['confirmed', 'checked-in', 'completed', 'no-show'].includes(b.status)),
  );
  protected readonly arrivals = computed(() => this.active().filter((b) => b.start === this.day));
  /** Ticket orders are counted per show instead of listed one by one. */
  protected readonly arrivalList = computed(() =>
    this.arrivals().filter((b) => b.kind !== 'ticket'),
  );
  protected readonly shows = computed(() =>
    this.events
      .shows()
      .filter((s) => s.date === this.day && s.status === 'on-sale')
      .map((s) => ({
        ...s,
        event: this.events.event(s.eventId)!,
        room: this.isSeated() ? this.events.mapOf(s).name : '',
        sales: this.events.sales(s),
      })),
  );
  private readonly spacesToday = computed(
    () => this.events.spaces().filter((s) => this.spaces.slots(s.unitId, this.day).length).length,
  );
  protected readonly departures = computed(() =>
    this.active().filter((b) => b.end === this.day && b.status !== 'no-show'),
  );
  protected readonly staying = computed(() =>
    this.active().filter(
      (b) => b.start < this.day && b.end > this.day && b.status === 'checked-in',
    ),
  );

  protected readonly stats = computed(() => {
    const p = this.property()!;
    if (p.kind === 'stay') {
      const nights = p.roomTypes.map((r) =>
        nightState(
          r,
          this.day,
          this.store.select('rates')(),
          this.bookings.mine(),
          this.store.select('calendarLinks')(),
        ),
      );
      const units = p.roomTypes.reduce((sum, r) => sum + r.units, 0);
      const sold = nights.reduce((sum, n) => sum + n.sold, 0);
      return [
        {
          label: $localize`Arriving`,
          value: this.arrivals().length,
          hint: $localize`${this.waiting(this.arrivals())}:arrivals: still to check in`,
        },
        {
          label: $localize`Leaving`,
          value: this.departures().length,
          hint: $localize`due out today`,
        },
        {
          label: $localize`Staying on`,
          value: this.staying().length,
          hint: $localize`no action needed`,
        },
        {
          label: $localize`Rooms sold tonight`,
          value: $localize`${sold}:sold: of ${units}:units:`,
          hint: $localize`${nights.reduce((s, n) => s + n.free, 0)}:nights: still free`,
        },
      ];
    }
    if (isSeated(p.kind)) {
      const shows = this.shows();
      const total = (pick: (s: (typeof shows)[number]['sales']) => number) =>
        shows.reduce((sum, s) => sum + pick(s.sales), 0);
      const [seats, sold, admitted] = [
        total((s) => s.seats),
        total((s) => s.sold),
        total((s) => s.admitted),
      ];
      const { one, many } = this.events.roomWord();
      const rooms = new Set(shows.map((s) => s.room)).size;
      return [
        {
          label: this.showsToday(),
          value: shows.length,
          hint: $localize`in ${rooms}:rooms: ${rooms === 1 ? one : many}:many:`,
        },
        { label: $localize`Tickets sold`, value: sold, hint: $localize`for today` },
        {
          label: $localize`Seats filled`,
          value: `${seats ? Math.round((sold / seats) * 100) : 0}%`,
          hint: $localize`${seats - sold}:sold: not sold`,
        },
        {
          label: $localize`Admitted`,
          value: admitted,
          hint: $localize`${sold - admitted}:admitted: still to arrive`,
        },
      ];
    }
    const list = this.arrivals().filter((b) => b.status !== 'no-show');
    if (p.kind === 'hall') {
      const spaces = list.filter((b) => b.kind === 'space');
      const shows = this.shows();
      const sold = shows.reduce((sum, s) => sum + s.sales.sold, 0);
      const admitted = shows.reduce((sum, s) => sum + s.sales.admitted, 0);
      return [
        {
          label: $localize`Space bookings`,
          value: spaces.length,
          hint: $localize`${this.waiting(spaces)}:spaces: still to start`,
        },
        {
          label: $localize`Spaces in use today`,
          value: $localize`${this.spacesToday()}:date: of ${this.events.spaces().length}:count:`,
          hint: $localize`bookings and shows`,
        },
        {
          label: $localize`Shows`,
          value: shows.length,
          hint: $localize`${sold}:sold: tickets sold`,
        },
        {
          label: $localize`Admitted`,
          value: admitted,
          hint: $localize`${sold - admitted}:admitted: still to arrive`,
        },
      ];
    }
    return [
      {
        label: $localize`Table bookings`,
        value: list.length,
        hint: $localize`${this.waiting(list)}:list: still to arrive`,
      },
      {
        label: $localize`Covers`,
        value: list.reduce((sum, b) => sum + b.guests, 0),
        hint: $localize`guests booked today`,
      },
      {
        label: $localize`Seated now`,
        value: list.filter((b) => b.status === 'checked-in').length,
        hint: $localize`tables in use`,
      },
    ];
  });

  protected readonly tasks = computed<Task[]>(() => {
    const out: Task[] = [];
    const add = (count: number, icon: IconName, link: string, one: string, many: string) => {
      if (count) out.push({ icon, link, text: `${count} ${count === 1 ? one : many}` });
    };
    add(
      this.bookings.awaiting().length,
      'clock',
      '/bookings',
      $localize`booking request to answer`,
      $localize`booking requests to answer`,
    );
    add(
      this.changes.waiting().length,
      'clock',
      '/bookings',
      $localize`guest wants to stay longer`,
      $localize`guests want to stay longer`,
    );
    if (this.session.canManage() && this.session.hasFeature('calendar-sync'))
      add(
        this.calendars.clashes().length,
        'triangle-alert',
        '/calendar-sync',
        $localize`room sold twice on two calendars`,
        $localize`rooms sold twice on two calendars`,
      );
    if (this.session.hasFeature('messages'))
      add(
        this.engagement.unread(),
        'message-square',
        '/messages',
        $localize`unread message`,
        $localize`unread messages`,
      );
    const property = this.property();
    if (this.session.canManage() && property)
      for (const d of this.documents.of(property))
        if (d.state !== 'ok')
          out.push({
            icon: 'triangle-alert',
            link: `/properties/${property.id}/listing/documents`,
            text: `${DOCUMENT_NAMES[d.type]} ${expiryText(d)}`,
          });
    if (this.session.canManage()) {
      const open = this.engagement.reviews().filter((r) => !r.reply && !r.hidden).length;
      if (this.session.hasFeature('reviews'))
        add(
          open,
          'star',
          '/reviews',
          $localize`review without a reply`,
          $localize`reviews without a reply`,
        );
      const view = this.views.current();
      if (
        view?.versions.length &&
        JSON.stringify(view.draft) !== JSON.stringify(view.versions[0].layout)
      ) {
        out.push({
          icon: 'layout-grid',
          link: '/booking-view',
          text: $localize`${this.isHall() ? $localize`Space` : $localize`Table`}:word: plan changes not published yet`,
        });
      }
    }
    if (
      this.session.canManage() &&
      (this.isHall() || this.isSeated()) &&
      this.session.hasFeature('events')
    ) {
      const drafts = this.events.shows().filter((s) => s.status === 'draft' && s.date >= this.day);
      add(
        drafts.length,
        'ticket',
        '/events',
        $localize`show not on sale yet`,
        $localize`shows not on sale yet`,
      );
    }
    return out;
  });
  protected readonly text = KIND_TEXT;

  protected unit(b: Booking): string {
    return this.bookings.unitName(b);
  }

  protected checkIn(b: Booking): void {
    this.bookings.checkIn(b.id);
    this.toast.show(`${b.guestName} ${KIND_TEXT[b.kind].arrived}`);
  }

  protected checkOut(b: Booking): void {
    void this.collect.finish(b);
  }

  private waiting(list: Booking[]): number {
    return list.filter((b) => b.status === 'confirmed').length;
  }
}
