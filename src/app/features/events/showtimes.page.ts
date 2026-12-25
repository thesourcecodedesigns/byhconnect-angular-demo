import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { tiersOf } from '@byh/layout';

import { MAX_RUN_DAYS } from '../../core/data/showtimes';
import { addDays, toMinutes, toTime, today } from '../../core/dates';
import type { MovieFormat, VenueEvent } from '../../core/models';
import { EventsService, type MovieRun } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { ClockPipe } from '../../ui/time.pipe';
import { MoviePreviewComponent } from './movie-preview.component';
import { MAX_TICKET_PRICE } from './seat-prices.component';
import { showState } from './show-state';
import { TermPipe } from '../../ui/term.pipe';

/** One day of a cinema, screen by screen, and a form that adds many showtimes at once. */
@Component({
  selector: 'app-showtimes-page',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
  ],
  templateUrl: './showtimes.page.html',
  styleUrl: './showtimes.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowtimesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    remove: (clock: unknown) => $localize`Remove ${clock}:clock:`,
    showtime: $localize`showtime`,
    showtimes: $localize`showtimes`,
    andGoOnSale: $localize` and go on sale at once.`,
    asDrafts: $localize` as drafts.`,
    does: $localize`does`,
    do: $localize`do`,
    is: $localize`is`,
    are: $localize`are`,
    today: $localize`Today`,
    show: $localize`show`,
    shows: $localize`shows`,
    seatsSoldFor: (title: unknown) => $localize`Seats sold for ${title}:title:`,
  };

  /** The movie to add showtimes for, from the address. */
  readonly movie = input<string>();

  protected readonly session = inject(SessionService);
  protected readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  protected readonly now = today();
  protected readonly week = Array.from({ length: 7 }, (_, i) => addDays(this.now, i));
  protected readonly day = signal(this.now);
  protected readonly maxDays = MAX_RUN_DAYS;

  private readonly shows = computed(() =>
    this.service.shows().filter((s) => s.date === this.day() && s.status !== 'cancelled'),
  );
  protected readonly screens = computed(() =>
    this.service.maps().map((m) => ({
      id: m.id,
      name: m.name,
      shows: this.shows()
        .filter((s) => s.seatMapId === m.id)
        .map((s) => {
          const event = this.service.event(s.eventId)!;
          return {
            ...s,
            event,
            ends: toTime(toMinutes(s.time) + event.durationMinutes),
            sales: this.service.sales(s),
            state: showState(s),
          };
        }),
    })),
  );
  protected readonly drafts = computed(() => this.shows().filter((s) => s.status === 'draft'));

  /** Other days that have shows waiting, so they are not forgotten. */
  protected readonly draftDays = computed(() => [
    ...new Set(
      this.service
        .shows()
        .filter((s) => s.status === 'draft' && s.date >= this.now && s.date !== this.day())
        .map((s) => s.date),
    ),
  ]);

  protected putDraftsOnSale(): void {
    const drafts = this.drafts();
    const problems = drafts.map((s) => this.service.putOnSale(s.id)).filter((p) => p !== null);
    const done = drafts.length - problems.length;
    this.toast.show(
      problems.length
        ? $localize`${done}:done: of ${drafts.length}:count: went on sale. ${problems[0]}:problems:`
        : $localize`${done}:done: ${done === 1 ? $localize`show is` : $localize`shows are`}:word: on sale`,
    );
  }

  protected preview(): void {
    this.dialog.open(MoviePreviewComponent, {
      width: '28rem',
      maxWidth: '96vw',
      autoFocus: 'dialog',
    });
  }

  // Adding showtimes -----------------------------------------------------

  protected readonly formats: MovieFormat[] = ['2D', '3D'];
  protected readonly run = linkedSignal<MovieRun | null>(() => {
    const movie = this.service.event(this.movie() ?? '');
    return movie && this.session.canManage() ? this.newRun(movie) : null;
  });
  protected readonly newTime = signal('');
  protected readonly languages = computed(() =>
    languagesOf(this.service.event(this.run()?.eventId ?? '')),
  );
  protected readonly tiers = computed(() => {
    const map = this.service.map(this.run()?.seatMapId ?? '');
    return map ? tiersOf(map.versions[0]?.layout ?? map.draft) : [];
  });
  protected readonly plan = computed(() => {
    const run = this.run();
    return run && !this.runProblem() ? this.service.planRun(run) : null;
  });
  /** What is still wrong with the form, or null when showtimes can be worked out. */
  protected readonly runProblem = computed(() => {
    const run = this.run();
    if (!run) return null;
    if (!run.from || !run.to) return $localize`Choose the first and the last day.`;
    if (run.from < this.now) return $localize`Choose today or a later first day.`;
    if (run.to < run.from) return $localize`The last day is before the first one.`;
    if (run.to > addDays(run.from, MAX_RUN_DAYS - 1))
      return $localize`Add up to ${MAX_RUN_DAYS}:MAX_RUN_DAYS: days at a time.`;
    if (!run.times.length) return $localize`Add at least one time.`;
    return null;
  });
  protected readonly ready = computed(() => {
    const run = this.run();
    return !!run && this.service.readyToSell(run);
  });

  protected startAdding(): void {
    this.run.set(this.newRun(this.service.events()[0]));
  }

  private newRun(movie: VenueEvent): MovieRun {
    const screen = this.service.maps()[0];
    return {
      eventId: movie.id,
      seatMapId: screen?.id ?? '',
      format: '2D',
      language: languagesOf(movie)[0],
      from: this.day(),
      to: addDays(this.day(), 6),
      times: [],
      prices: { ...screen?.prices },
    };
  }

  protected edit(patch: Partial<MovieRun>): void {
    this.run.update((r) => r && { ...r, ...patch });
  }

  protected chooseMovie(eventId: string): void {
    this.edit({ eventId, language: languagesOf(this.service.event(eventId))[0] });
  }

  protected chooseScreen(seatMapId: string): void {
    this.edit({ seatMapId, prices: { ...this.service.map(seatMapId)?.prices } });
  }

  protected addTime(): void {
    const time = this.newTime();
    if (!time) return;
    this.edit({ times: [...new Set([...this.run()!.times, time])].sort() });
    this.newTime.set('');
  }

  protected removeTime(time: string): void {
    this.edit({ times: this.run()!.times.filter((t) => t !== time) });
  }

  protected setPrice(tierId: string, label: string, field: HTMLInputElement): void {
    const price = Number(field.value);
    if (!Number.isInteger(price) || price < 1 || price > MAX_TICKET_PRICE) {
      this.toast.show($localize`Enter the ${label}:label: price in whole rupees, up to ₹1,00,000`);
      field.value = String(this.run()!.prices[tierId] || '');
      return;
    }
    this.edit({ prices: { ...this.run()!.prices, [tierId]: price } });
  }

  protected add(): void {
    const run = this.run();
    if (!run || !this.plan()?.add.length) return;
    const { added, onSale } = this.service.addRun(run);
    this.day.set(run.from);
    this.run.set(null);
    this.toast.show(
      $localize`${added}:added: ${added === 1 ? $localize`showtime` : $localize`showtimes`}:word: added${onSale ? $localize` and on sale` : $localize`. Put them on sale when you are ready.`}:word2:`,
    );
  }
}

const languagesOf = (movie: VenueEvent | undefined): string[] =>
  (movie?.language ?? '')
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);
