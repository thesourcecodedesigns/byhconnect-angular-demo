import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALL_IN_SERVICE, type OutOfService } from '@byh/layout';
import { OutOfServiceEditor } from '@byh/layout/out-of-service';

import type { Booking, Layout } from '../core/models';
import { IconComponent } from './icon.component';

const SHOWN = 5;

/** Takes seats, tables, spaces or stands out of service, and names the bookings that need a new place. */
@Component({
  selector: 'app-service-panel',
  imports: [DatePipe, IconComponent, OutOfServiceEditor, RouterLink],
  template: `
    <p class="notice">
      <app-icon name="info" />
      <span i18n
        >For something broken or under repair. It counts at once, without publishing, until you put
        it back.</span
      >
    </p>
    <byh-out-of-service
      [category]="category()"
      [layout]="layout()"
      [outOfService]="outOfService() ?? none"
      (outOfServiceChange)="changed.emit($event)"
    >
      @if (affected().length; as n) {
        <div class="notice notice--wait" role="status">
          <app-icon name="triangle-alert" />
          <div>
            <p i18n>
              {{ n }} upcoming {{ n === 1 ? texts.bookingNeeds : texts.bookingsNeed }} another
              place. They are not cancelled, so tell the {{ n === 1 ? texts.guest : texts.guests }}.
            </p>
            @for (b of shown(); track b.id) {
              <p>
                <a class="link" [routerLink]="['/bookings', b.id]"
                  >{{ b.guestName }}, {{ b.code }}</a
                >, {{ b.start | date: 'd MMM' }}
              </p>
            }
            @if (n > shown().length) {
              <p i18n>And {{ n - shown().length }} more.</p>
            }
          </div>
        </div>
      }
    </byh-out-of-service>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicePanelComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    bookingNeeds: $localize`booking needs`,
    bookingsNeed: $localize`bookings need`,
    guest: $localize`guest`,
    guests: $localize`guests`,
  };

  readonly category = input.required<string>();
  readonly layout = input.required<Layout>();
  readonly outOfService = input<OutOfService>();
  /** Upcoming bookings of what is out of service, earliest first. */
  readonly affected = input<Booking[]>([]);
  readonly changed = output<OutOfService>();

  protected readonly none = ALL_IN_SERVICE;
  protected readonly shown = computed(() => this.affected().slice(0, SHOWN));
}
