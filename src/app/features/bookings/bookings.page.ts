import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';

import { today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { BookingsService } from '../../core/services/bookings.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { InrPipe } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';

type Filter = 'reply' | 'upcoming' | 'now' | 'past' | 'cancelled';

@Component({
  selector: 'app-bookings-page',
  imports: [
    ClockPipe,
    DatePipe,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './bookings.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingsPage {
  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingsService);
  private readonly properties = inject(PropertiesService);
  private readonly toast = inject(ToastService);

  protected readonly isStay = computed(() => this.session.property()?.kind === 'stay');
  protected readonly search = signal('');
  private readonly chosen = signal<Filter | null>(null);
  private readonly limit = signal(25);

  private readonly byFilter = computed<Record<Filter, Booking[]>>(() => {
    const day = today();
    const all = this.service.mine();
    return {
      reply: all.filter((b) => b.status === 'awaiting'),
      now: all.filter((b) => b.status === 'checked-in'),
      upcoming: all.filter(
        (b) => ['confirmed', 'awaiting-payment'].includes(b.status) && b.end >= day,
      ),
      past: all
        .filter(
          (b) =>
            ['completed', 'no-show'].includes(b.status) ||
            (b.status === 'confirmed' && b.end < day),
        )
        .reverse(),
      cancelled: all
        .filter((b) => ['cancelled', 'declined', 'expired'].includes(b.status))
        .reverse(),
    };
  });

  protected readonly filters = computed(() =>
    (
      [
        ['reply', 'Needs a reply'],
        ['upcoming', 'Upcoming'],
        ['now', this.isStay() ? 'Staying now' : 'Seated now'],
        ['past', 'Past'],
        ['cancelled', 'Cancelled'],
      ] as [Filter, string][]
    )
      .map(([id, label]) => ({ id, label, count: this.byFilter()[id].length }))
      .filter((f) => f.id !== 'reply' || f.count || this.session.property()?.acceptFirst),
  );

  protected readonly filter = computed<Filter>(
    () => this.chosen() ?? (this.byFilter().reply.length ? 'reply' : 'upcoming'),
  );

  private readonly found = computed(() => {
    const text = this.search().trim().toLowerCase();
    if (!text) return this.byFilter()[this.filter()];
    return this.service
      .mine()
      .filter((b) =>
        [b.guestName, b.code, b.guestPhone].some((v) => v.toLowerCase().includes(text)),
      );
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));
  protected readonly hidden = computed(() => this.found().length - this.rows().length);

  protected choose(f: Filter): void {
    this.chosen.set(f);
    this.search.set('');
    this.limit.set(25);
  }

  protected showMore(): void {
    this.limit.update((n) => n + 25);
  }

  protected unit(b: Booking): string {
    return this.service.unitName(b);
  }

  protected setAcceptFirst(on: boolean): void {
    this.properties.setAcceptFirst(this.session.property()!.id, on);
    this.toast.show(
      on ? 'New bookings now wait for you to accept them' : 'New bookings now confirm at once',
    );
  }
}
