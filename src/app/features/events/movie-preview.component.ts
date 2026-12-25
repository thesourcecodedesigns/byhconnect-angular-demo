import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { type Availability, hasStarted } from '../../core/data/event-rules';
import { today } from '../../core/dates';
import type { EventShow, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { ClockPipe } from '../../ui/time.pipe';
import { TicketPreviewComponent } from './ticket-preview.component';
import { TermPipe } from '../../ui/term.pipe';

const STATES: Record<Availability, string> = {
  available: $localize`Available`,
  filling: $localize`Filling fast`,
  'sold-out': $localize`Sold out`,
};

interface MovieGroup {
  movie: VenueEvent;
  versions: { label: string; shows: (EventShow & { state: Availability; text: string })[] }[];
}

/** What a guest sees of a cinema: a day, its movies and their showtimes. A time opens the seats. */
@Component({
  selector: 'app-movie-preview',
  imports: [TermPipe, ClockPipe, DatePipe, MatDialogModule],
  template: `
    <div class="phone">
      <header>
        <h2>{{ cinema()?.name }}</h2>
      </header>
      <div class="days" role="group" aria-label="Day" i18n-aria-label>
        @for (d of days(); track d) {
          <button type="button" class="chip" [attr.aria-pressed]="d === day()" (click)="day.set(d)">
            {{ d === now ? texts.today : (d | date: 'EEE, d MMM') }}
          </button>
        }
      </div>
      <div class="plan stack">
        @for (g of groups(); track g.movie.id) {
          <article>
            <img [src]="g.movie.image" alt="" />
            <div class="stack">
              <div>
                <strong>{{ g.movie.title }}</strong>
                <p class="small muted" i18n>
                  {{ g.movie.certificate }}, {{ g.movie.genre | term }},
                  {{ g.movie.durationMinutes }} min
                </p>
              </div>
              @for (v of g.versions; track v.label) {
                <div>
                  <p class="small">{{ v.label }}</p>
                  <div class="row">
                    @for (s of v.shows; track s.id) {
                      <button
                        type="button"
                        class="time num"
                        [attr.data-state]="s.state"
                        [attr.aria-label]="(s.time | clock) + ', ' + s.text"
                        [disabled]="s.state === 'sold-out'"
                        (click)="open(s)"
                      >
                        {{ s.time | clock }}
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </article>
        } @empty {
          <p class="empty" i18n>No showtimes on sale on this day.</p>
        }
      </div>
      <p class="row small legend">
        @for (s of legend; track s.id) {
          <span class="row"><span class="mark" [attr.data-state]="s.id"></span>{{ s.text }}</span>
        }
      </p>
    </div>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--outline" mat-dialog-close i18n>Close preview</button>
    </mat-dialog-actions>
  `,
  styleUrl: '../spaces/guest-phone.scss',
  styles: `
    .days {
      display: flex;
      flex: none;
      gap: 0.5rem;
      overflow-x: auto;
    }
    .days .chip {
      flex: none;
    }
    .plan {
      align-content: start;
    }
    article {
      display: grid;
      grid-template-columns: 4.5rem minmax(0, 1fr);
      gap: 0.75rem;
      padding: 0.75rem;
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-surface);
    }
    img {
      width: 100%;
      aspect-ratio: 2 / 3;
      object-fit: cover;
      border-radius: var(--byh-radius-sm);
    }
    .time {
      min-height: 2.25rem;
      padding: 0 0.625rem;
      border: 1px solid;
      border-radius: var(--byh-radius-sm);
      background: var(--byh-bg-surface);
      font: inherit;
      font-size: var(--byh-text-sm);
      font-weight: 600;
      cursor: pointer;
    }
    [data-state='available'] {
      color: var(--byh-text-success);
    }
    [data-state='filling'] {
      color: var(--byh-text-warning);
    }
    [data-state='sold-out'] {
      color: var(--byh-text-secondary);
      text-decoration: line-through;
      cursor: default;
    }
    .legend,
    .legend .row {
      gap: 0.375rem 0.75rem;
    }
    .legend .row {
      gap: 0.375rem;
    }
    .mark {
      width: 0.75rem;
      height: 0.75rem;
      border: 2px solid;
      border-radius: 0.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoviePreviewComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    today: $localize`Today`,
  };

  private readonly service = inject(EventsService);
  private readonly dialog = inject(MatDialog);

  protected readonly cinema = inject(SessionService).property;
  protected readonly now = today();
  protected readonly legend = Object.entries(STATES).map(([id, text]) => ({ id, text }));

  private readonly onSale = computed(() =>
    this.service
      .shows()
      .filter((s) => s.status === 'on-sale' && s.date >= this.now && !hasStarted(s)),
  );
  protected readonly days = computed(() => [...new Set(this.onSale().map((s) => s.date))]);
  protected readonly day = linkedSignal(() => this.days()[0] ?? this.now);

  protected readonly groups = computed<MovieGroup[]>(() => {
    const movies = new Map<string, MovieGroup>();
    for (const show of this.onSale()) {
      if (show.date !== this.day()) continue;
      const movie = this.service.event(show.eventId)!;
      const group = movies.get(movie.id) ?? { movie, versions: [] };
      movies.set(movie.id, group);
      const label = `${show.language}, ${show.format}`;
      let version = group.versions.find((v) => v.label === label);
      if (!version) group.versions.push((version = { label, shows: [] }));
      const state = this.service.availability(show);
      version.shows.push({ ...show, state, text: STATES[state].toLowerCase() });
    }
    return [...movies.values()];
  });

  protected open(show: EventShow): void {
    this.dialog.open(TicketPreviewComponent, {
      data: { event: this.service.event(show.eventId)!, showId: show.id },
      width: '28rem',
      maxWidth: '96vw',
      autoFocus: 'dialog',
    });
  }
}
