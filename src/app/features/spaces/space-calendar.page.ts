import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { addDays, toMinutes, toTime, today } from '../../core/dates';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { SpacesService } from '../../core/services/spaces.service';
import { IconComponent } from '../../ui/icon.component';
import { clock } from '../../ui/time.pipe';

/** "10 AM" or "7:15 PM", to fit a narrow day. */
const short = (minutes: number): string => clock(toTime(minutes)).replace(':00', '');

/** A week of every space, side by side, so staff can see what is free. */
@Component({
  selector: 'app-space-calendar-page',
  imports: [DatePipe, IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Space calendar</h1>
          <p>Each space is booked on its own. Shows with tickets on sale take their space too.</p>
        </div>
        <div class="row">
          <button
            type="button"
            class="btn btn--outline btn--icon"
            aria-label="Previous week"
            [disabled]="from() <= day"
            (click)="move(-7)"
          >
            <app-icon name="chevron-left" />
          </button>
          <strong class="num" aria-live="polite"
            >{{ from() | date: 'd MMM' }} to {{ dates()[6] | date: 'd MMM y' }}</strong
          >
          <button
            type="button"
            class="btn btn--outline btn--icon"
            aria-label="Next week"
            (click)="move(7)"
          >
            <app-icon name="chevron-right" />
          </button>
        </div>
      </div>

      @if (rows().length) {
        <div class="scroll" tabindex="0" role="region" aria-label="Spaces by day">
          <table>
            <thead>
              <tr>
                <th scope="col">Space</th>
                @for (d of dates(); track d) {
                  <th scope="col" [class.now]="d === day">{{ d | date: 'EEE, d MMM' }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.id) {
                <tr>
                  <th scope="row">
                    {{ r.label }}<span class="small muted">up to {{ r.seats }}</span>
                  </th>
                  @for (c of r.days; track c.date) {
                    <td>
                      @for (s of c.slots; track s.text) {
                        <a
                          class="slot"
                          [class.show]="s.showId"
                          [routerLink]="s.link"
                          [queryParams]="s.showId ? { show: s.showId } : {}"
                        >
                          <span class="num">{{ s.text }}</span>
                          <strong>{{ s.label }}</strong>
                          @if (s.showId) {
                            <span class="sr-only">(show)</span>
                          }
                        </a>
                      }
                      @if (r.out) {
                        <span class="slot closed">Out of service</span>
                      } @else if (c.closed) {
                        <span class="slot closed">Closed</span>
                      } @else if (!c.slots.length) {
                        <span class="free">Free</span>
                      }
                      @if (!c.closed && !r.out) {
                        @for (h of c.closedHours; track h) {
                          <span class="slot closed">Closed {{ h }}</span>
                        }
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="row small">
          <span class="key"></span>Guest booking <span class="key show"></span>Ticketed show
        </div>
      } @else {
        <section class="panel">
          <p class="empty">Publish a space plan first, under Booking view.</p>
        </section>
      }
    </div>
  `,
  styleUrl: './space-calendar.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpaceCalendarPage {
  private readonly session = inject(SessionService);
  private readonly spaces = inject(SpacesService);
  private readonly events = inject(EventsService);

  protected readonly day = today();
  protected readonly from = signal(this.day);
  protected readonly dates = computed(() =>
    Array.from({ length: 7 }, (_, i) => addDays(this.from(), i)),
  );
  protected readonly rows = computed(() => {
    const propertyId = this.session.property()?.id ?? '';
    return this.events.spaces().map((s) => ({
      id: s.unitId,
      label: s.label,
      seats: s.seats,
      out: this.spaces.isOut(propertyId, s.unitId),
      days: this.dates().map((date) => ({
        date,
        closed: this.spaces.isClosed(propertyId, s.unitId, date),
        closedHours: this.spaces
          .closedHours(propertyId, s.unitId, date)
          .map((h) => `${short(toMinutes(h.from))} to ${short(toMinutes(h.to))}`),
        slots: this.spaces.slots(s.unitId, date).map((x) => ({
          label: x.label,
          showId: x.showId,
          text: `${short(x.from)} to ${x.to === 1440 ? 'midnight' : short(x.to)}`,
          link: !x.showId
            ? ['/bookings', x.bookingId!]
            : this.session.hasFeature('events')
              ? ['/events', this.events.show(x.showId)!.eventId]
              : null,
        })),
      })),
    }));
  });

  protected move(days: number): void {
    this.from.update((d) => {
      const next = addDays(d, days);
      return next < this.day ? this.day : next;
    });
  }
}
