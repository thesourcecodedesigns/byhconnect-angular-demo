import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { addDays, eachDate, parseIsoDate, toIsoDate, today } from '../../core/dates';
import { RatesService } from '../../core/services/rates.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

/** The Monday on or before a date. */
const weekStart = (iso: string): string => addDays(iso, -((parseIsoDate(iso).getDay() + 6) % 7));
const firstOfMonth = (iso: string): string => `${iso.slice(0, 7)}-01`;
const nextMonth = (iso: string, by: number): string => {
  const d = parseIsoDate(iso);
  return toIsoDate(new Date(d.getFullYear(), d.getMonth() + by, 1));
};

@Component({
  selector: 'app-rates-page',
  imports: [
    DatePipe,
    IconComponent,
    InrPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './rates.page.html',
  styleUrl: './rates.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    nightsIn: (date: unknown) => $localize`Nights in ${date}:date:`,
    free: (free: unknown) => $localize`${free}:free: free`,
    onText: (outside: unknown) => $localize`On ${outside}:outside:`,
    blocked: $localize`Blocked`,
    full: $localize`Full`,
    room: $localize`room`,
    rooms: $localize`rooms`,
    night: $localize`night`,
    nights: $localize`nights`,
  };

  protected readonly session = inject(SessionService);
  private readonly rates = inject(RatesService);
  private readonly toast = inject(ToastService);

  protected readonly day = today();
  protected readonly weekdayNames = [
    $localize`Mon`,
    $localize`Tue`,
    $localize`Wed`,
    $localize`Thu`,
    $localize`Fri`,
    $localize`Sat`,
    $localize`Sun`,
  ];
  protected readonly month = signal(firstOfMonth(this.day));

  protected readonly rooms = computed(() => this.session.property()?.roomTypes ?? []);
  private readonly roomId = signal('');
  protected readonly room = computed(
    () => this.rooms().find((r) => r.id === this.roomId()) ?? this.rooms()[0],
  );

  protected readonly days = computed(() => {
    const room = this.room();
    if (!room) return [];
    const start = weekStart(this.month());
    const lastDay = addDays(nextMonth(this.month(), 1), -1);
    return eachDate(start, addDays(weekStart(lastDay), 7)).map((date) => ({
      ...this.rates.night(room, date),
      inMonth: date.slice(0, 7) === this.month().slice(0, 7),
      past: date < this.day,
    }));
  });

  // Selection: the first click starts a range and the second one ends it.
  protected readonly from = linkedSignal<unknown, string>({
    source: () => this.room()?.id,
    computation: () => '',
  });
  protected readonly to = linkedSignal<unknown, string>({
    source: () => this.room()?.id,
    computation: () => '',
  });
  private readonly picking = signal(false);
  protected readonly weekdays = signal<number[]>([]);
  protected readonly nights = computed(() =>
    this.from() && this.to() >= this.from()
      ? eachDate(this.from(), addDays(this.to(), 1)).filter(
          (d) => !this.weekdays().length || this.weekdays().includes(parseIsoDate(d).getDay()),
        ).length
      : 0,
  );

  protected readonly price = signal('');
  protected readonly blocked = signal('');
  protected readonly minStay = signal('');
  protected readonly closedToArrival = signal<boolean | null>(null);

  protected readonly problem = computed(() => {
    if (!this.nights())
      return this.from() ? $localize`These dates have none of the weekdays you chose.` : null;
    if (this.price() && !(Number(this.price()) >= 100))
      return $localize`The price must be at least ₹100.`;
    if (this.minStay() && !(Number(this.minStay()) >= 1 && Number(this.minStay()) <= 30))
      return $localize`Minimum stay is 1 to 30 nights.`;
    if (
      this.blocked() &&
      !(Number(this.blocked()) >= 0 && Number(this.blocked()) <= this.room()!.units)
    ) {
      return $localize`This room type has ${this.room()!.units}:units: ${this.room()!.units === 1 ? $localize`room` : $localize`rooms`}:word:.`;
    }
    return null;
  });
  protected readonly hasEdit = computed(
    () => !!this.price() || !!this.blocked() || !!this.minStay() || this.closedToArrival() !== null,
  );

  protected openRoom(id: string): void {
    this.roomId.set(id);
    this.clear();
  }

  protected goMonth(by: number): void {
    this.month.update((m) => nextMonth(m, by));
  }

  protected canGoBack(): boolean {
    return this.month() > firstOfMonth(this.day);
  }

  protected pick(date: string): void {
    if (this.picking() && date >= this.from()) {
      this.to.set(date);
      this.picking.set(false);
      return;
    }
    this.from.set(date);
    this.to.set(date);
    this.picking.set(true);
  }

  protected inRange(date: string): boolean {
    return !!this.from() && date >= this.from() && date <= this.to();
  }

  protected toggleWeekday(index: number): void {
    const day = (index + 1) % 7;
    this.weekdays.update((list) =>
      list.includes(day) ? list.filter((d) => d !== day) : [...list, day],
    );
  }

  protected hasWeekday(index: number): boolean {
    return this.weekdays().includes((index + 1) % 7);
  }

  protected clear(): void {
    this.from.set('');
    this.to.set('');
    this.picking.set(false);
    this.weekdays.set([]);
    this.clearEdit();
  }

  protected apply(): void {
    const number = (v: string) => (v === '' ? undefined : Math.floor(Number(v)));
    const { nights, capped } = this.rates.apply(this.room()!, {
      from: this.from(),
      to: this.to(),
      weekdays: this.weekdays(),
      price: number(this.price()),
      blocked: number(this.blocked()),
      minStay: number(this.minStay()),
      closedToArrival: this.closedToArrival() ?? undefined,
    });
    this.toast.show(
      $localize`${nights}:nights: ${nights === 1 ? $localize`night` : $localize`nights`}:word: updated` +
        (capped
          ? $localize`. On ${capped}:dates:, fewer rooms were blocked because the others are sold.`
          : ''),
    );
    this.clearEdit();
  }

  private clearEdit(): void {
    this.price.set('');
    this.blocked.set('');
    this.minStay.set('');
    this.closedToArrival.set(null);
  }
}
