import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import type { Property } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { SeatPricesComponent } from '../../events/seat-prices.component';
import { ListingStep } from '../listing-step';

@Component({
  selector: 'app-ticket-prices-step',
  imports: [SeatPricesComponent],
  providers: [{ provide: ListingStep, useExisting: TicketPricesStepComponent }],
  template: `
    <p class="muted" i18n>
      The usual price of each seat type, before tax. You can change the prices of any single show
      later.
    </p>
    @for (m of service.maps(); track m.id) {
      <app-seat-prices [mapId]="m.id" />
    } @empty {
      <p class="empty" i18n>Draw the seats first. Each seat type gets its own price.</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketPricesStepComponent extends ListingStep {
  readonly property = input.required<Property>();
  protected readonly service = inject(EventsService);

  /** Each price saves itself. */
  collect(): Partial<Property> {
    return {};
  }
}
