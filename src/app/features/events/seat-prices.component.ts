import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { tiersOf } from '../../core/data/event-rules';
import { allUnits } from '../../core/data/layout-checks';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';

export const MAX_TICKET_PRICE = 100_000;

/** The usual ticket price of each seat type on a screen or in a room. New shows start with these. */
@Component({
  selector: 'app-seat-prices',
  imports: [MatFormFieldModule, MatInputModule],
  template: `
    <section class="panel panel--flush">
      <h2>{{ map()?.name }}</h2>
      <ul class="list">
        @for (t of tiers(); track t.id) {
          <li>
            <div class="grow">
              <strong>{{ t.label }}</strong>
              <p class="small muted">{{ t.seats }} {{ t.seats === 1 ? 'seat' : 'seats' }}</p>
            </div>
            <mat-form-field class="price" subscriptSizing="dynamic">
              <mat-label>{{ t.label }} price</mat-label>
              <span matTextPrefix>₹&nbsp;</span>
              <input
                matInput
                type="number"
                min="1"
                [value]="t.price || ''"
                (change)="save(t.id, t.label, $any($event.target))"
              />
            </mat-form-field>
          </li>
        } @empty {
          <li class="muted">Draw the seats first. Each seat type gets its own price.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .price {
      width: 11rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatPricesComponent {
  readonly mapId = input.required<string>();
  private readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);

  protected readonly map = computed(() => this.service.map(this.mapId()));
  protected readonly tiers = computed(() => {
    const map = this.map();
    if (!map) return [];
    const seats = allUnits(map.draft);
    return tiersOf(map.draft).map((t) => ({
      ...t,
      seats: seats.filter((s) => s.sectionId === t.id).length,
      price: map.prices?.[t.id] ?? 0,
    }));
  });

  protected save(tierId: string, label: string, field: HTMLInputElement): void {
    const price = Number(field.value);
    if (!Number.isInteger(price) || price < 1 || price > MAX_TICKET_PRICE) {
      this.toast.show(`Enter the ${label} price in whole rupees, up to ₹1,00,000`);
      field.value = String(this.map()?.prices?.[tierId] || '');
      return;
    }
    this.service.setMapPrice(this.mapId(), tierId, price);
    this.toast.show(`${label} price saved. New shows start with it.`);
  }
}
