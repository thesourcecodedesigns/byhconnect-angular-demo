import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { drinksLeft, handOverProblem } from '../../core/data/drinks';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { ToastService } from '../../core/services/toast.service';

/** The drinks on one ticket, and the buttons to hand them over at the counter. */
@Component({
  selector: 'app-drinks-order',
  template: `
    @let b = booking();
    <ul>
      @for (d of b.drinks; track d.drinkId) {
        @let left = d.quantity - d.collected;
        <li>
          <div class="grow">
            <strong>{{ d.quantity }} × {{ d.name }}</strong>
            @if (d.alcoholic) {
              <span class="tag tag--wait">Alcoholic</span>
            }
            <p class="small muted">
              {{
                left === 0
                  ? 'All collected'
                  : d.collected
                    ? d.collected + ' collected, ' + left + ' to go'
                    : 'Not collected yet'
              }}
            </p>
          </div>
          @if (!problem()) {
            @if (d.collected) {
              <button
                type="button"
                class="btn btn--text btn--sm"
                [attr.aria-label]="'Put back one ' + d.name"
                (click)="give(d.drinkId, -1)"
              >
                Put back 1
              </button>
            }
            @if (left > 1) {
              <button
                type="button"
                class="btn btn--outline btn--sm"
                [attr.aria-label]="'Hand over one ' + d.name"
                (click)="give(d.drinkId, 1)"
              >
                Hand over 1
              </button>
            }
            @if (left) {
              <button
                type="button"
                class="btn btn--sm"
                [attr.aria-label]="'Hand over ' + left + ' ' + d.name"
                (click)="give(d.drinkId, left)"
              >
                {{ left > 1 ? 'Hand over all ' + left : 'Hand over' }}
              </button>
            }
          }
        </li>
      }
    </ul>
    @if (left()) {
      @if (problem(); as why) {
        <p class="small muted">{{ why }}</p>
      } @else {
        @if (alcohol()) {
          <p class="small">Check the age of whoever collects an alcoholic drink.</p>
        }
        @if (b.drinks.length > 1) {
          <div>
            <button type="button" class="btn btn--accent" (click)="giveAll()">
              Mark everything collected
            </button>
          </div>
        }
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 0;
      border-top: 1px solid var(--byh-border-subtle);
    }
    li:first-child {
      border-top: 0;
      padding-top: 0;
    }
    .grow {
      flex: 1 1 10rem;
      min-width: 0;
    }
    .tag {
      margin-left: 0.375rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrinksOrderComponent {
  readonly booking = input.required<Booking>();

  private readonly service = inject(BookingsService);
  private readonly toast = inject(ToastService);

  protected readonly problem = computed(() => handOverProblem(this.booking()));
  protected readonly left = computed(() => drinksLeft(this.booking().drinks));
  protected readonly alcohol = computed(() =>
    this.booking().drinks.some((d) => d.alcoholic && d.collected < d.quantity),
  );

  protected give(drinkId: string, count: number): void {
    const problem = this.service.handOver(this.booking().id, drinkId, count);
    if (problem) this.toast.show(problem);
  }

  protected giveAll(): void {
    this.toast.show(this.service.handOverAll(this.booking().id) ?? 'All drinks collected');
  }
}
