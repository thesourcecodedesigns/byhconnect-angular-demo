import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

import { isClosed, isTableTaken } from '../../core/data/availability';
import { sectionKey } from '../../core/data/layout-checks';
import { MockStore } from '../../core/data/mock-store';
import { addDays, toMinutes, toTime, today } from '../../core/dates';
import type { BookingView, UnitStatus } from '../../core/models';
import { SettingsService } from '../../core/services/settings.service';
import { LayoutViewComponent } from '../../layout-view/layout-view.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** The guest's table picker at phone size, drawn with the same component as the editor. */
@Component({
  selector: 'app-guest-preview',
  imports: [ClockPipe, DatePipe, InrPipe, LayoutViewComponent, MatDialogModule],
  template: `
    <div class="phone">
      <header>
        <h2>{{ data.name }}</h2>
        <label
          >Date
          <select (change)="date.set($any($event.target).value)">
            @for (d of dates; track d) {
              <option [value]="d">{{ d | date: 'EEE, d MMM' }}</option>
            }
          </select>
        </label>
        <label
          >Time
          <select (change)="time.set($any($event.target).value)">
            @for (t of times; track t) {
              <option [value]="t" [selected]="t === time()">{{ t | clock }}</option>
            }
          </select>
        </label>
        <label
          >Guests
          <select (change)="party.set(+$any($event.target).value)">
            @for (n of parties; track n) {
              <option [value]="n" [selected]="n === party()">{{ n }}</option>
            }
          </select>
        </label>
      </header>
      <div class="row floors">
        @for (f of data.view.draft.floors; track f.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="f.id === floor().id"
            (click)="floorId.set(f.id)"
          >
            {{ f.label }}
          </button>
        }
      </div>
      <div class="plan">
        <app-layout-view [floor]="floor()" [statuses]="statuses()" (pick)="toggle($event)" />
      </div>
      <footer aria-live="polite">
        @if (picked(); as u) {
          <span
            ><strong>Table {{ u.label }}</strong> seats {{ u.seats }}. {{ hold | inr }} hold.</span
          >
        } @else {
          <span>Choose a free table</span>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--outline" mat-dialog-close>Close preview</button>
    </mat-dialog-actions>
  `,
  styles: `
    .phone {
      display: grid;
      grid-template-rows: auto auto minmax(0, 1fr) auto;
      gap: 0.75rem;
      width: min(100%, 24rem);
      height: min(42rem, 78dvh);
      margin: 1rem auto 0;
      padding: 1rem;
      border-radius: var(--byh-radius-lg);
      background: var(--byh-bg-app);
    }
    header {
      display: grid;
      grid-template-columns: 1.3fr 1.2fr 0.8fr;
      gap: 0.5rem;
    }
    h2 {
      grid-column: 1 / -1;
    }
    label {
      font-size: var(--byh-text-xs);
      font-weight: 600;
    }
    select {
      display: block;
      width: 100%;
      min-height: 2.5rem;
      padding: 0 0.375rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-sm);
      background: var(--byh-bg-surface);
      font: inherit;
      font-size: var(--byh-text-sm);
    }
    .plan {
      overflow-y: auto;
    }
    footer {
      padding: 0.75rem 1rem;
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-dark);
      color: var(--byh-text-inverse);
      font-size: var(--byh-text-md);
    }
    mat-dialog-actions {
      padding: 0.75rem 1.25rem 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestPreviewComponent {
  protected readonly data = inject<{ name: string; view: BookingView }>(MAT_DIALOG_DATA);
  private readonly bookings = inject(MockStore).select('bookings');

  protected readonly hold = inject(SettingsService).all().tableHold;
  protected readonly dates = Array.from({ length: 7 }, (_, i) => addDays(today(), i));
  protected readonly times = this.slots();
  protected readonly parties = Array.from(
    { length: this.data.view.options.maxParty - this.data.view.options.minParty + 1 },
    (_, i) => i + this.data.view.options.minParty,
  );
  protected readonly date = signal(today());
  protected readonly time = signal(this.times.find((t) => t >= '19:30') ?? this.times[0]);
  protected readonly party = signal(Math.max(2, this.data.view.options.minParty));
  protected readonly floorId = signal('');
  protected readonly floor = computed(
    () =>
      this.data.view.draft.floors.find((f) => f.id === this.floorId()) ??
      this.data.view.draft.floors[0],
  );
  private readonly pickedId = linkedSignal<unknown, string | null>({
    source: () => [this.date(), this.time(), this.party(), this.floorId()],
    computation: () => null,
  });
  protected readonly picked = computed(() =>
    this.floor().units.find((u) => u.unitId === this.pickedId()),
  );

  /** Tables too small for the party are shown as taken, as in the guest app. */
  protected readonly statuses = computed<Record<string, UnitStatus>>(() => {
    const { options, closures } = this.data.view;
    return Object.fromEntries(
      this.floor().units.map((u): [string, UnitStatus] => {
        if (isClosed(u.unitId, sectionKey(this.floor().id, u.sectionId), this.date(), closures))
          return [u.unitId, 'closed'];
        if (isTableTaken(u.unitId, this.date(), this.time(), options.visitMinutes, this.bookings()))
          return [u.unitId, 'booked'];
        if (u.seats < this.party()) return [u.unitId, 'closed'];
        return [u.unitId, u.unitId === this.pickedId() ? 'selected' : 'available'];
      }),
    );
  });

  protected toggle(id: string | null): void {
    this.pickedId.update((now) => (now === id ? null : id));
  }

  private slots(): string[] {
    const { firstSlot, lastSlot } = this.data.view.options;
    const out: string[] = [];
    for (let m = toMinutes(firstSlot); m <= toMinutes(lastSlot); m += 30) out.push(toTime(m));
    return out.length ? out : [firstSlot];
  }
}
