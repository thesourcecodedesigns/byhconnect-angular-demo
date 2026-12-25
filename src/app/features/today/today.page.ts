import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { nightState } from '../../core/data/availability';
import { listingQuality, stepTitle } from '../../core/data/listing-quality';
import { MockStore } from '../../core/data/mock-store';
import { today } from '../../core/dates';
import type { Booking } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { BookingsService } from '../../core/services/bookings.service';
import { EngagementService } from '../../core/services/engagement.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import type { IconName } from '../../ui/icons';
import { IconComponent } from '../../ui/icon.component';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';

interface Task {
  icon: IconName;
  text: string;
  link: string;
}

@Component({
  selector: 'app-today-page',
  imports: [ClockPipe, DatePipe, IconComponent, NgTemplateOutlet, RouterLink, StatusTagComponent],
  templateUrl: './today.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TodayPage {
  protected readonly session = inject(SessionService);
  private readonly store = inject(MockStore);
  private readonly bookings = inject(BookingsService);
  private readonly engagement = inject(EngagementService);
  private readonly views = inject(BookingViewService);
  private readonly toast = inject(ToastService);

  protected readonly day = today();
  protected readonly property = this.session.property;
  protected readonly isStay = computed(() => this.property()?.kind === 'stay');
  protected readonly takesBookings = computed(() =>
    ['live', 'suspended'].includes(this.property()?.status ?? ''),
  );
  protected readonly quality = computed(() => {
    const p = this.property();
    return p ? listingQuality(p, this.views.tableCount(p.id)) : null;
  });
  protected readonly stepTitle = stepTitle;

  private readonly active = computed(() =>
    this.bookings
      .mine()
      .filter((b) => ['confirmed', 'checked-in', 'completed', 'no-show'].includes(b.status)),
  );
  protected readonly arrivals = computed(() => this.active().filter((b) => b.start === this.day));
  protected readonly departures = computed(() =>
    this.active().filter((b) => b.end === this.day && b.status !== 'no-show'),
  );
  protected readonly staying = computed(() =>
    this.active().filter(
      (b) => b.start < this.day && b.end > this.day && b.status === 'checked-in',
    ),
  );

  protected readonly stats = computed(() => {
    const p = this.property()!;
    if (p.kind === 'stay') {
      const nights = p.roomTypes.map((r) =>
        nightState(r, this.day, this.store.select('rates')(), this.bookings.mine()),
      );
      const units = p.roomTypes.reduce((sum, r) => sum + r.units, 0);
      const sold = nights.reduce((sum, n) => sum + n.sold, 0);
      return [
        {
          label: 'Arriving',
          value: this.arrivals().length,
          hint: `${this.waiting(this.arrivals())} still to check in`,
        },
        { label: 'Leaving', value: this.departures().length, hint: 'due out today' },
        { label: 'Staying on', value: this.staying().length, hint: 'no action needed' },
        {
          label: 'Rooms sold tonight',
          value: `${sold} of ${units}`,
          hint: `${nights.reduce((s, n) => s + n.free, 0)} still free`,
        },
      ];
    }
    const list = this.arrivals().filter((b) => b.status !== 'no-show');
    return [
      {
        label: 'Table bookings',
        value: list.length,
        hint: `${this.waiting(list)} still to arrive`,
      },
      {
        label: 'Covers',
        value: list.reduce((sum, b) => sum + b.guests, 0),
        hint: 'guests booked today',
      },
      {
        label: 'Seated now',
        value: list.filter((b) => b.status === 'checked-in').length,
        hint: 'tables in use',
      },
    ];
  });

  protected readonly tasks = computed<Task[]>(() => {
    const out: Task[] = [];
    const add = (count: number, icon: IconName, link: string, one: string, many: string) => {
      if (count) out.push({ icon, link, text: `${count} ${count === 1 ? one : many}` });
    };
    add(
      this.bookings.awaiting().length,
      'clock',
      '/bookings',
      'booking request to answer',
      'booking requests to answer',
    );
    add(
      this.engagement.unread(),
      'message-square',
      '/messages',
      'unread message',
      'unread messages',
    );
    if (this.session.canManage()) {
      const open = this.engagement.reviews().filter((r) => !r.reply).length;
      add(open, 'star', '/reviews', 'review without a reply', 'reviews without a reply');
      const view = this.views.current();
      if (
        view?.versions.length &&
        JSON.stringify(view.draft) !== JSON.stringify(view.versions[0].layout)
      ) {
        out.push({
          icon: 'layout-grid',
          link: '/booking-view',
          text: 'Table plan changes not published yet',
        });
      }
    }
    return out;
  });

  protected unit(b: Booking): string {
    return this.bookings.unitName(b);
  }

  protected checkIn(b: Booking): void {
    this.bookings.checkIn(b.id);
    this.toast.show(`${b.guestName} ${b.kind === 'stay' ? 'checked in' : 'seated'}`);
  }

  protected checkOut(b: Booking): void {
    this.bookings.complete(b.id);
    this.toast.show(
      `${b.guestName} ${b.kind === 'stay' ? 'checked out' : 'has left. The table is free'}`,
    );
  }

  private waiting(list: Booking[]): number {
    return list.filter((b) => b.status === 'confirmed').length;
  }
}
