import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

import { ticketTotal } from '../../core/data/event-rules';
import { MAX_TICKETS } from '../../core/data/reference.data';
import type { UnitStatus, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { LayoutViewComponent } from '../../layout-view/layout-view.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** The guest's seat picker at phone size. */
@Component({
  selector: 'app-ticket-preview',
  imports: [ClockPipe, DatePipe, InrPipe, LayoutViewComponent, MatDialogModule],
  template: `
    @let s = show();
    <div class="phone">
      <header>
        <h2>{{ data.event.title }}</h2>
        <p class="wide small">{{ s.date | date: 'EEE, d MMM' }} at {{ s.time | clock }}</p>
      </header>
      @if (layout().floors.length > 1) {
        <div class="row">
          @for (f of layout().floors; track f.id) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="f.id === floor().id"
              (click)="levelId.set(f.id)"
            >
              {{ f.label }}
            </button>
          }
        </div>
      }
      <div class="row small">
        @for (t of sales().tiers; track t.id) {
          <span class="row key">
            <span class="dot" [attr.data-tier]="tierIndex(t.id)"></span>{{ t.label }}
            {{ t.price ? (t.price | inr) : 'not set' }}
          </span>
        }
      </div>
      <div class="plan">
        <app-layout-view
          class="seats"
          [floor]="floor()"
          [statuses]="statuses()"
          (pick)="toggle($event)"
        />
      </div>
      <footer aria-live="polite">
        @if (picked().length) {
          <p>
            <strong>{{ total() | inr }}</strong> for {{ picked().length }}
            {{ picked().length === 1 ? 'seat' : 'seats' }}
          </p>
          <p class="small">{{ seatsText() }}</p>
        } @else {
          <p>Choose up to {{ max }} seats</p>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end">
      @if (s.status === 'on-sale') {
        <button type="button" class="btn" [disabled]="!picked().length" (click)="buy()">
          Demo: buy as a guest
        </button>
      }
      <button type="button" class="btn btn--outline" mat-dialog-close>Close preview</button>
    </mat-dialog-actions>
  `,
  styleUrls: ['../spaces/guest-phone.scss', './tier-dot.scss'],
  styles: `
    .key {
      gap: 0.375rem;
    }
    .plan {
      overflow-x: auto;
    }
    .seats {
      min-width: 36rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketPreviewComponent {
  protected readonly data = inject<{ event: VenueEvent; showId: string }>(MAT_DIALOG_DATA);
  private readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);

  protected readonly max = MAX_TICKETS;
  protected readonly show = computed(() => this.service.show(this.data.showId)!);
  protected readonly layout = computed(() => this.service.layoutOf(this.show()));
  protected readonly sales = computed(() => this.service.sales(this.show()));
  protected readonly levelId = signal('');
  protected readonly floor = computed(
    () => this.layout().floors.find((f) => f.id === this.levelId()) ?? this.layout().floors[0],
  );

  private readonly chosen = signal<string[]>([]);
  /** Guests see a seat that is held back as sold. */
  private readonly taken = computed<Record<string, UnitStatus>>(() =>
    Object.fromEntries(
      Object.keys(this.service.statuses(this.show())).map((id) => [id, 'booked' as const]),
    ),
  );
  /** Seats that somebody else takes drop out by themselves. */
  protected readonly picked = computed(() => this.chosen().filter((id) => !this.taken()[id]));
  protected readonly statuses = computed<Record<string, UnitStatus>>(() => ({
    ...this.taken(),
    ...Object.fromEntries(this.picked().map((id) => [id, 'selected' as const])),
  }));
  protected readonly total = computed(() => ticketTotal(this.layout(), this.show(), this.picked()));
  protected readonly seatsText = computed(() => this.service.seatsText(this.show(), this.picked()));

  protected tierIndex(id: string): number {
    return this.layout().floors[0].sections.findIndex((s) => s.id === id);
  }

  protected toggle(id: string | null): void {
    if (!id) return;
    const now = this.picked();
    if (now.includes(id)) this.chosen.set(now.filter((x) => x !== id));
    else if (now.length < MAX_TICKETS) this.chosen.set([...now, id]);
    else this.toast.show(`One booking takes up to ${MAX_TICKETS} seats`);
  }

  protected buy(): void {
    const seats = this.seatsText();
    const result = this.service.buy(this.data.showId, this.picked());
    this.toast.show('problem' in result ? result.problem : `${seats} sold. See it under Bookings.`);
  }
}
