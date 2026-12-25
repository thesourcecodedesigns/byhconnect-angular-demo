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

import { TICKET_REFUNDS } from '../../core/data/event-rules';
import { addDays, today } from '../../core/dates';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { LayoutViewComponent } from '../../layout-view/layout-view.component';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe, inr } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';
import { showState } from './show-state';
import { TicketPreviewComponent } from './ticket-preview.component';

const MAX_PRICE = 100_000;

/** One event: its shows, ticket sales, prices and who sits where. */
@Component({
  selector: 'app-event-detail-page',
  imports: [
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutViewComponent,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  templateUrl: './event-detail.page.html',
  styleUrls: ['./event-detail.page.scss', './tier-dot.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailPage {
  readonly id = input.required<string>();
  /** The show to open, from the address. */
  readonly show = input<string>();

  protected readonly session = inject(SessionService);
  private readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);

  protected readonly day = today();
  protected readonly refunds = TICKET_REFUNDS;
  protected readonly event = computed(() => this.service.event(this.id()));
  protected readonly shows = computed(() =>
    this.service.showsOf(this.id()).map((s) => ({ ...s, state: showState(s) })),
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
        this.shows().find((s) => s.date >= this.day && s.status !== 'cancelled') ??
        this.shows().at(-1)
      )?.id ?? ''
    );
  }
  protected readonly current = computed(
    () => this.shows().find((s) => s.id === this.showId()) ?? this.shows()[0] ?? null,
  );
  protected readonly upcoming = computed(() => (this.current()?.date ?? '') >= this.day);

  protected readonly sales = computed(() => {
    const show = this.current();
    return show ? this.service.sales(show) : null;
  });
  protected readonly statuses = computed(() => {
    const show = this.current();
    return show ? this.service.statuses(show) : {};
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
  protected readonly seatId = linkedSignal<string, string | null>({
    source: this.showId,
    computation: () => null,
  });
  protected readonly seat = computed(() => {
    const unit = this.layout()
      ?.floors.flatMap((f) => f.units)
      .find((u) => u.unitId === this.seatId());
    const show = this.current();
    if (!unit || !show) return null;
    return {
      ...unit,
      tier: this.sales()!.tiers.find((t) => t.id === unit.sectionId)?.label ?? '',
      held: show.heldSeats.includes(unit.unitId),
      order: this.service.orderFor(show.id, unit.unitId),
    };
  });

  /** Colours follow the order of the tiers on the level that is open. */
  protected tierIndex(id: string): number {
    return this.layout()?.floors[0].sections.findIndex((s) => s.id === id) ?? 0;
  }

  protected setPrice(tierId: string, label: string, field: HTMLInputElement): void {
    const show = this.current()!;
    const price = Number(field.value);
    if (!Number.isInteger(price) || price < 1 || price > MAX_PRICE) {
      this.toast.show(`Enter the ${label} price in whole rupees, up to ₹1,00,000`);
      field.value = String(show.prices[tierId] || '');
      return;
    }
    this.service.setPrice(show.id, tierId, price);
    this.toast.show(
      show.status === 'on-sale'
        ? `${label} is now ${inr(price)}. Tickets already sold keep their price.`
        : `${label} price saved`,
    );
  }

  protected putOnSale(): void {
    this.toast.show(
      this.service.putOnSale(this.current()!.id) ?? 'Tickets are on sale. The space is taken too.',
    );
  }

  protected toggleHeld(): void {
    const seat = this.seat()!;
    this.service.toggleHeld(this.current()!.id, seat.unitId);
    this.toast.show(seat.held ? `${seat.label} is on sale again` : `${seat.label} is held back`);
  }

  protected async cancel(): Promise<void> {
    const show = this.current()!;
    const orders = this.service.openOrders(show.id);
    const refund = orders.reduce((sum, b) => sum + b.amount, 0);
    const reason = await this.confirm.ask({
      title: 'Cancel this show?',
      body: orders.length
        ? `${orders.length} ${orders.length === 1 ? 'order is' : 'orders are'} refunded in full, ${inr(refund)} in all. This cannot be undone.`
        : 'No tickets are sold. This cannot be undone.',
      action: 'Cancel show',
      keep: 'Keep show',
      danger: true,
      reasons: ['Performer cannot attend', 'Too few tickets sold', 'Problem at the venue'],
    });
    if (!reason) return;
    this.service.cancelShow(show.id, reason);
    this.toast.show(orders.length ? 'Show cancelled and guests refunded' : 'Show cancelled');
  }

  protected removeDraft(): void {
    this.service.removeDraftShow(this.current()!.id);
    this.showId.set('');
    this.toast.show('Show removed');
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
    if (!a.date || !a.time || !a.gatesOpen) return 'Fill in the date and both times.';
    if (a.date < this.day) return 'Choose today or a later date.';
    if (a.gatesOpen > a.time) return 'Gates must open before the show starts.';
    if (
      this.shows().some((s) => s.status !== 'cancelled' && s.date === a.date && s.time === a.time)
    )
      return 'This event already has a show at that time.';
    return null;
  });

  protected startAdding(): void {
    this.adding.set({ date: addDays(this.day, 14), time: '19:30', gatesOpen: '18:30' });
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
      prices: { ...this.current()?.prices },
    });
    this.adding.set(null);
    this.showId.set(id);
    this.toast.show('Show added. Check the prices, then put it on sale.');
  }
}
