import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ALL_IN_SERVICE, isOutOfService, standName, standsOf } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { hasStarted, ticketRules } from '../../core/data/event-rules';
import { addDays, today } from '../../core/dates';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';
import { MAX_TICKET_PRICE } from './seat-prices.component';
import { showState } from './show-state';
import { TicketPreviewComponent } from './ticket-preview.component';
import { TermPipe } from '../../ui/term.pipe';

/** One event: its shows, ticket sales, prices and who sits where. */
@Component({
  selector: 'app-event-detail-page',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutViewer,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  templateUrl: './event-detail.page.html',
  styleUrls: ['./event-detail.page.scss', './tier-dot.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    andOver: (minAge: unknown) => $localize`${minAge}:minAge: and over`,
    allAges: $localize`all ages`,
    today: $localize`Today`,
    showtimes: $localize`Showtimes`,
    shows: $localize`Shows`,
    doorsOpen: $localize`Doors open`,
    gatesOpen: $localize`Gates open`,
    starts: $localize`Starts`,
    showStarts: $localize`Show starts`,
    whenTicketsGoOn: $localize`When tickets go on sale, the seats stay as they are drawn now.`,
    whenTicketsGoOn2: $localize`When tickets go on sale, the show takes its space and keeps this seat map.`,
    haveLeft: (left: unknown) => $localize`${left}:left: have left`,
    guests: $localize`guests`,
    moreOutOfService: (out: unknown) => $localize`${out}:out: more out of service`,
    notOnSale: $localize`not on sale`,
    heldBack: (held: unknown) => $localize`, ${held}:held: held back`,
    outOfService: (out: unknown) => $localize`, ${out}:out: out of service`,
    heldBack2: $localize`Held back`,
    free: $localize`Free`,
    putBackOnSale: $localize`Put back on sale`,
    holdBack: $localize`Hold back`,
    heldBack3: $localize`held back`,
    notSet: $localize`Not set`,
    screen: $localize`Screen`,
    ground: $localize`Ground`,
    room: $localize`Room`,
    seats: $localize`Seats`,
    seatMap: $localize`Seat map`,
    noShowtimesYetAdd: $localize`No showtimes yet. Add them for one screen and several days at once.`,
    noSYetAdd: (word: unknown) =>
      $localize`No ${word}:word:s yet. Add a date and time, set prices, then put tickets on sale.`,
    movie: $localize`movie`,
    match: $localize`match`,
    event: $localize`event`,
  };

  readonly id = input.required<string>();
  /** The show to open, from the address. */
  readonly show = input<string>();

  protected readonly session = inject(SessionService);
  protected readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);
  private readonly settings = inject(SettingsService);

  protected readonly day = today();
  protected readonly cinema = this.service.isCinema;
  protected readonly seated = this.service.seated;
  protected readonly stadium = this.service.isStadium;
  /** What a show is called here, inside a sentence. */
  protected readonly word = computed(() =>
    this.seated() && !this.cinema() ? $localize`date` : $localize`show`,
  );
  protected readonly max = this.service.maxTickets;
  protected readonly refunds = computed(() => {
    const rules = ticketRules(this.session.property()?.kind, this.settings.tickets());
    return this.cinema() ? rules : $localize`${rules}:rules:, then no refund`;
  });
  protected readonly event = computed(() => this.service.event(this.id()));
  protected readonly shows = computed(() =>
    this.service.showsOf(this.id()).map((s) => ({
      ...s,
      state: showState(s),
      room: this.seated() ? this.service.mapOf(s).name : '',
    })),
  );
  /** A movie plays many times a day, so its day comes first and then its time. */
  protected readonly days = computed(() =>
    this.cinema() ? [...new Set(this.shows().map((s) => s.date))] : [],
  );
  protected readonly choices = computed(() =>
    this.cinema() ? this.shows().filter((s) => s.date === this.current()?.date) : this.shows(),
  );

  /** Opens the show in the address, else the next one, else the last one. */
  protected readonly showId = linkedSignal<string | undefined, string>({
    source: () => `${this.id()}/${this.show() ?? ''}`,
    // Selling or adding a show must not switch to another one.
    computation: () => untracked(() => this.firstShow()),
  });
  private firstShow(): string {
    return (
      (
        this.shows().find((s) => s.id === this.show()) ??
        this.shows().find(
          (s) => s.date >= this.day && s.status !== 'cancelled' && !hasStarted(s),
        ) ??
        this.shows().at(-1)
      )?.id ?? ''
    );
  }
  protected readonly current = computed(
    () => this.shows().find((s) => s.id === this.showId()) ?? this.shows()[0] ?? null,
  );
  protected readonly upcoming = computed(() => {
    const show = this.current();
    return !!show && show.date >= this.day && !hasStarted(show);
  });

  protected readonly sales = computed(() => {
    const show = this.current();
    return show ? this.service.sales(show) : null;
  });
  protected readonly statuses = computed(() => {
    const show = this.current();
    return show ? this.service.statuses(show) : {};
  });
  protected readonly out = computed(() => {
    const show = this.current();
    return show ? this.service.outOfService(show) : ALL_IN_SERVICE;
  });
  protected readonly saleProblem = computed(() => {
    const show = this.current();
    return show?.status === 'draft' ? this.service.saleProblem(show) : null;
  });

  protected readonly layout = computed(() => {
    const show = this.current();
    return show ? this.service.layoutOf(show) : null;
  });
  protected readonly levelId = signal('');
  protected readonly floor = computed(() => {
    const floors = this.layout()?.floors ?? [];
    return floors.find((f) => f.id === this.levelId()) ?? floors[0] ?? null;
  });
  /** The stands of a stadium, with what is sold in each. */
  protected readonly stands = computed(() => {
    const layout = this.layout();
    return layout ? standsOf(layout, this.statuses(), this.out()) : [];
  });
  protected readonly openedStand = computed(() => {
    const floor = this.floor();
    const stand = this.stands().find((s) => s.id === floor?.id);
    return floor && stand ? { ...stand, name: standName(floor) } : null;
  });

  protected openStand(id: string): void {
    this.levelId.set(id);
    this.seatId.set(null);
  }

  protected holdStand(hold: boolean): void {
    const stand = this.openedStand()!;
    this.service.holdStand(this.current()!.id, stand.id, hold);
    this.toast.show(
      hold
        ? $localize`The free seats of ${stand.label}:label: are held back`
        : $localize`${stand.label}:label: is on sale again`,
    );
  }

  protected readonly seatId = linkedSignal<string, string | null>({
    source: this.showId,
    computation: () => null,
  });
  protected readonly seat = computed(() => {
    const floor = this.layout()?.floors.find((f) =>
      f.units.some((u) => u.unitId === this.seatId()),
    );
    const unit = floor?.units.find((u) => u.unitId === this.seatId());
    const show = this.current();
    if (!unit || !show) return null;
    return {
      ...unit,
      tier: this.sales()!.tiers.find((t) => t.id === unit.sectionId)?.label ?? '',
      out: isOutOfService(this.out(), floor!.id, unit.unitId),
      held: show.heldSeats.includes(unit.unitId),
      order: this.service.orderFor(show.id, unit.unitId),
    };
  });

  /** Colours follow the order of the tiers on the level that is open. */
  protected tierIndex(id: string): number {
    return this.layout()?.floors[0].sections.findIndex((s) => s.id === id) ?? 0;
  }

  protected openDay(date: string): void {
    this.showId.set(this.shows().find((s) => s.date === date)!.id);
  }

  protected setPrice(tierId: string, label: string, field: HTMLInputElement): void {
    const show = this.current()!;
    const price = Number(field.value);
    if (!Number.isInteger(price) || price < 1 || price > MAX_TICKET_PRICE) {
      this.toast.show($localize`Enter the ${label}:label: price in whole rupees, up to ₹1,00,000`);
      field.value = String(show.prices[tierId] || '');
      return;
    }
    this.service.setPrice(show.id, tierId, price);
    this.toast.show(
      show.status === 'on-sale'
        ? $localize`${label}:label: is now ${inr(price)}:amount:. Tickets already sold keep their price.`
        : $localize`${label}:label: price saved`,
    );
  }

  protected putOnSale(): void {
    this.toast.show(
      this.service.putOnSale(this.current()!.id) ??
        (this.seated()
          ? $localize`Tickets are on sale`
          : $localize`Tickets are on sale. The space is taken too.`),
    );
  }

  protected toggleHeld(): void {
    const seat = this.seat()!;
    this.service.toggleHeld(this.current()!.id, seat.unitId);
    this.toast.show(
      seat.held
        ? $localize`${seat.label}:label: is on sale again`
        : $localize`${seat.label}:label: is held back`,
    );
  }

  protected async cancel(): Promise<void> {
    const show = this.current()!;
    const orders = this.service.openOrders(show.id);
    const refund = orders.reduce((sum, b) => sum + b.amount, 0);
    const reason = await this.confirm.ask({
      title: $localize`Cancel this ${this.word()}:word:?`,
      body: orders.length
        ? $localize`${orders.length}:count: ${orders.length === 1 ? $localize`order is` : $localize`orders are`}:word: refunded in full, ${inr(refund)}:amount: in all. This cannot be undone.`
        : $localize`No tickets are sold. This cannot be undone.`,
      action: $localize`Cancel ${this.word()}:word:`,
      keep: $localize`Keep ${this.word()}:word:`,
      danger: true,
      reasons: [
        this.cinema()
          ? $localize`Projector or sound fault`
          : this.stadium()
            ? $localize`Rain, or the ground is not fit to play`
            : this.seated()
              ? $localize`Speaker cannot attend`
              : $localize`Performer cannot attend`,
        ...(this.stadium() ? [$localize`A team cannot play`] : []),
        $localize`Too few tickets sold`,
        $localize`Problem at the venue`,
      ],
    });
    if (!reason) return;
    this.service.cancelShow(show.id, reason);
    this.toast.show(
      orders.length ? $localize`Show cancelled and guests refunded` : $localize`Show cancelled`,
    );
  }

  protected removeDraft(): void {
    this.service.removeDraftShow(this.current()!.id);
    this.showId.set('');
    this.toast.show($localize`Show removed`);
  }

  protected preview(): void {
    this.dialog.open(TicketPreviewComponent, {
      data: { event: this.event()!, showId: this.current()!.id },
      width: '28rem',
      maxWidth: '96vw',
      autoFocus: 'dialog',
    });
  }

  // A new show starts with the prices of the show that is open --------------

  protected readonly adding = signal<{ date: string; time: string; gatesOpen: string } | null>(
    null,
  );
  protected readonly addProblem = computed(() => {
    const a = this.adding();
    if (!a) return null;
    if (!a.date || !a.time || !a.gatesOpen) return $localize`Fill in the date and both times.`;
    if (a.date < this.day) return $localize`Choose today or a later date.`;
    if (a.gatesOpen > a.time)
      return $localize`${this.stadium() ? $localize`Gates` : $localize`Doors`}:word: must open before the start.`;
    if (
      this.shows().some((s) => s.status !== 'cancelled' && s.date === a.date && s.time === a.time)
    )
      return $localize`This ${this.stadium() ? $localize`match` : $localize`event`}:word: already has a ${this.word()}:word2: at that time.`;
    return null;
  });

  protected startAdding(): void {
    this.adding.set({
      date: addDays(this.day, 14),
      ...(this.stadium()
        ? { time: '19:30', gatesOpen: '17:30' }
        : this.seated()
          ? { time: '10:00', gatesOpen: '09:30' }
          : { time: '19:30', gatesOpen: '18:30' }),
    });
  }

  protected editNew(patch: Partial<{ date: string; time: string; gatesOpen: string }>): void {
    this.adding.update((a) => a && { ...a, ...patch });
  }

  protected add(): void {
    const value = this.adding();
    if (!value || this.addProblem()) return;
    const id = this.service.addShow({
      ...value,
      eventId: this.id(),
      // The first date of a seminar starts with the usual prices of its room.
      prices: { ...(this.current()?.prices ?? this.service.map(this.event()!.seatMapId)?.prices) },
    });
    this.adding.set(null);
    this.showId.set(id);
    this.toast.show(
      this.stadium()
        ? $localize`Date added. Check the prices, then put it on sale.`
        : $localize`Show added. Check the prices, then put it on sale.`,
    );
  }
}
