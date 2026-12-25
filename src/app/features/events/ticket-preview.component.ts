import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

import { pickTogether } from '../../core/data/event-rules';
import type { UnitStatus, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { PriceBreakdownComponent } from '../../ui/price-breakdown.component';
import { LayoutViewComponent } from '../../layout-view/layout-view.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** The guest's seat picker at phone size. */
@Component({
  selector: 'app-ticket-preview',
  imports: [
    ClockPipe,
    DatePipe,
    InrPipe,
    LayoutViewComponent,
    MatDialogModule,
    PriceBreakdownComponent,
  ],
  template: `
    @let s = show();
    <div class="phone">
      <header>
        <h2>{{ data.event.title }}</h2>
        <p class="wide small">
          {{ s.date | date: 'EEE, d MMM' }} at {{ s.time | clock }}
          @if (s.seatMapId) {
            in {{ screen() }}. {{ s.language }}, {{ s.format }}
          }
        </p>
      </header>
      @if (together) {
        <div class="row" role="group" aria-label="How many seats?">
          <span class="small">How many seats?</span>
          @for (n of counts; track n) {
            <button
              type="button"
              class="count num"
              [attr.aria-pressed]="n === count()"
              [attr.aria-label]="n + (n === 1 ? ' seat' : ' seats')"
              (click)="setCount(n)"
            >
              {{ n }}
            </button>
          }
        </div>
      }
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
          <p class="small">{{ seatsText() }}</p>
          <app-price-breakdown
            class="small"
            kind="ticket"
            [parts]="quote().parts"
            [detail]="picked().length + (picked().length === 1 ? ' seat' : ' seats')"
          />
        } @else {
          <p>
            {{
              together
                ? 'Tap a seat. The ones next to it are chosen with it.'
                : 'Choose up to ' + max + ' seats'
            }}
          </p>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end">
      @if (s.status === 'on-sale') {
        <button
          type="button"
          class="btn"
          [disabled]="!picked().length || (together && picked().length < count())"
          (click)="buy()"
        >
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
    .count {
      width: 1.75rem;
      height: 1.75rem;
      padding: 0;
      border: 1px solid var(--byh-border-control);
      border-radius: 50%;
      background: var(--byh-bg-surface);
      color: inherit;
      font: inherit;
      font-size: var(--byh-text-sm);
      cursor: pointer;
    }
    .count[aria-pressed='true'] {
      border-color: var(--byh-bg-dark);
      background: var(--byh-bg-dark);
      color: var(--byh-text-inverse);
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

  protected readonly max = this.service.maxTickets();
  /** Cinemas and seminar halls ask how many seats first, then choose them side by side. */
  protected readonly together = this.service.seated();
  protected readonly counts = Array.from({ length: this.max }, (_, i) => i + 1);
  protected readonly count = signal(2);
  protected readonly screen = computed(() => this.service.mapOf(this.show()).name);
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
  protected readonly quote = computed(() => this.service.quote(this.show(), this.picked()));
  protected readonly seatsText = computed(() => this.service.seatsText(this.show(), this.picked()));

  protected tierIndex(id: string): number {
    return this.layout().floors[0].sections.findIndex((s) => s.id === id);
  }

  protected setCount(n: number): void {
    this.count.set(n);
    this.chosen.set(this.picked().slice(0, n));
  }

  protected toggle(id: string | null): void {
    if (!id) return;
    const now = this.picked();
    if (this.together) {
      const taken = new Set(Object.keys(this.taken()));
      this.chosen.set(pickTogether(this.layout(), taken, now, id, this.count()));
      return;
    }
    if (now.includes(id)) this.chosen.set(now.filter((x) => x !== id));
    else if (now.length < this.max) this.chosen.set([...now, id]);
    else this.toast.show(`One booking takes up to ${this.max} seats`);
  }

  protected buy(): void {
    const seats = this.seatsText();
    const result = this.service.buy(this.data.showId, this.picked());
    this.toast.show('problem' in result ? result.problem : `${seats} sold. See it under Bookings.`);
  }
}
