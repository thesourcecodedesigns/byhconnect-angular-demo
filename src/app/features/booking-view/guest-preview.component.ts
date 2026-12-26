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
import { ALL_IN_SERVICE, isOutOfService, sectionKey } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { isClosed, isTableTaken, openingProblem, visitSlot } from '../../core/data/availability';
import { MockStore } from '../../core/data/mock-store';
import { addDays, toMinutes, toTime, today } from '../../core/dates';
import type { BookingView, LayoutUnit, TableFilter, UnitStatus } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { tableHold } from '../../core/data/vendor-rules';
import { SettingsService } from '../../core/services/settings.service';
import { TablesService, hasPassed } from '../../core/services/tables.service';
import { ToastService } from '../../core/services/toast.service';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** Table sizes to choose from, as the fewest and the most seats. */
const SIZES: { label: string; min: number; max: number }[] = [
  { label: $localize`1 or 2 seats`, min: 1, max: 2 },
  { label: $localize`3 or 4 seats`, min: 3, max: 4 },
  { label: $localize`5 or more seats`, min: 5, max: Infinity },
];

/** The guest's table picker at phone size, drawn with the same component as the editor. */
@Component({
  selector: 'app-guest-preview',
  imports: [ClockPipe, DatePipe, InrPipe, LayoutViewer, MatDialogModule],
  template: `
    <div class="phone">
      <header>
        <h2>{{ data.name }}</h2>
        <label
          ><ng-container i18n>Date</ng-container>
          <select (change)="date.set($any($event.target).value)">
            @for (d of dates; track d) {
              <option [value]="d">{{ d | date: 'EEE, d MMM' }}</option>
            }
          </select>
        </label>
        <label
          ><ng-container i18n>Time</ng-container>
          <select (change)="time.set($any($event.target).value)">
            @for (t of times; track t) {
              <option [value]="t" [selected]="t === time()">{{ t | clock }}</option>
            }
          </select>
        </label>
        <label
          ><ng-container i18n>Guests</ng-container>
          <select (change)="party.set(+$any($event.target).value)">
            @for (n of parties; track n) {
              <option [value]="n" [selected]="n === party()">{{ n }}</option>
            }
          </select>
        </label>
        @if (has('section')) {
          <label
            ><ng-container i18n>Section</ng-container>
            <select (change)="section.set($any($event.target).value)">
              <option value="" i18n>Any</option>
              @for (s of floor().sections; track s.id) {
                <option [value]="s.id" [selected]="s.id === section()">{{ s.label }}</option>
              }
            </select>
          </label>
        }
        @if (has('size')) {
          <label
            ><ng-container i18n>Table size</ng-container>
            <select (change)="size.set($any($event.target).value)">
              <option value="" i18n>Any</option>
              @for (s of sizes; track s.label; let i = $index) {
                <option [value]="i">{{ s.label }}</option>
              }
            </select>
          </label>
        }
        @if (has('number')) {
          <label
            ><ng-container i18n>Table no.</ng-container>
            <input
              type="text"
              maxlength="6"
              autocomplete="off"
              [value]="number()"
              (input)="number.set($any($event.target).value)"
            />
          </label>
        }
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
        <byh-layout-viewer
          category="restaurant"
          [layout]="data.view.draft"
          [floorId]="floor().id"
          [statuses]="statuses()"
          [outOfService]="out"
          (pick)="toggle($event)"
        />
      </div>
      <footer aria-live="polite">
        @if (picked(); as u) {
          <span>
            <ng-container i18n
              ><strong>Table {{ u.label }}</strong> seats {{ u.seats }}.</ng-container
            >
            {{ hold ? texts.hold(hold | inr) : texts.noHold }}
          </span>
        } @else {
          <span>{{ anyFree() ? texts.chooseAFreeTable : texts.noTableFitsTry }}</span>
        }
      </footer>
    </div>
    <mat-dialog-actions align="end" class="actions">
      @if (canBook) {
        <button type="button" class="btn" [disabled]="!picked()" (click)="book()" i18n>
          Demo: book as a guest
        </button>
      }
      <button type="button" class="btn btn--outline" mat-dialog-close i18n>Close preview</button>
    </mat-dialog-actions>
  `,
  styles: `
    .actions {
      gap: 0.5rem;
    }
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
    select,
    input {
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    hold: (amount: unknown) => $localize`Pay ${amount}:amount: now. It comes off the bill.`,
    noHold: $localize`Nothing to pay now.`,
    chooseAFreeTable: $localize`Choose a free table`,
    noTableFitsTry: $localize`No table fits. Try another time or filter.`,
  };

  protected readonly data = inject<{ name: string; view: BookingView }>(MAT_DIALOG_DATA);
  protected readonly out = this.data.view.outOfService ?? ALL_IN_SERVICE;
  private readonly bookings = inject(MockStore).select('bookings');
  private readonly tables = inject(TablesService);
  private readonly toast = inject(ToastService);
  private readonly property = inject(PropertiesService).byId(this.data.view.propertyId)!;
  protected readonly canBook = this.property.status === 'live' && !!this.data.view.versions.length;

  protected readonly sizes = SIZES;
  protected readonly size = signal('');
  protected readonly number = signal('');
  /** Each floor has sections of its own, so another floor starts without a choice. */
  protected readonly section = linkedSignal<string, string>({
    source: () => this.floorId(),
    computation: () => '',
  });

  protected readonly hold = tableHold(inject(SettingsService).rules(this.property));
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
    source: () => [
      this.date(),
      this.time(),
      this.party(),
      this.floorId(),
      this.section(),
      this.size(),
      this.number(),
    ],
    computation: () => null,
  });
  protected readonly picked = computed(() =>
    this.floor().units.find((u) => u.unitId === this.pickedId()),
  );

  protected readonly anyFree = computed(() =>
    Object.values(this.statuses()).some((s) => s === 'available' || s === 'selected'),
  );

  /** Tables that do not suit the guest look closed, as in the guest app. */
  protected readonly statuses = computed<Record<string, UnitStatus>>(() => {
    const { options, closures } = this.data.view;
    const slot = visitSlot(this.time(), options.visitMinutes);
    const over =
      hasPassed(this.date(), this.time()) || !!openingProblem(this.property, this.date());
    return Object.fromEntries(
      this.floor().units.map((u): [string, UnitStatus] => {
        const section = sectionKey(this.floor().id, u.sectionId);
        if (
          over ||
          isOutOfService(this.out, this.floor().id, u.unitId) ||
          isClosed(u.unitId, section, this.date(), closures, slot)
        )
          return [u.unitId, 'closed'];
        if (isTableTaken(u.unitId, this.date(), this.time(), options.visitMinutes, this.bookings()))
          return [u.unitId, 'booked'];
        if (u.seats < this.party() || !this.suits(u)) return [u.unitId, 'closed'];
        return [u.unitId, u.unitId === this.pickedId() ? 'selected' : 'available'];
      }),
    );
  });

  protected toggle(id: string | null): void {
    this.pickedId.update((now) => (now === id ? null : id));
  }

  protected has(filter: TableFilter): boolean {
    return this.data.view.options.filters.includes(filter);
  }

  protected book(): void {
    const table = this.picked()!;
    const result = this.tables.book({
      propertyId: this.data.view.propertyId,
      unitId: table.unitId,
      date: this.date(),
      time: this.time(),
      guests: this.party(),
      payMethod: 'UPI',
    });
    this.toast.show(
      'problem' in result
        ? result.problem
        : $localize`Table ${table.label}:label: is booked. See it under Bookings.`,
    );
  }

  /** Whether a table matches what the guest filters by. */
  private suits(u: LayoutUnit): boolean {
    const size = this.size() ? SIZES[+this.size()] : null;
    const number = this.number().trim().toLowerCase();
    return (
      (!this.section() || u.sectionId === this.section()) &&
      (!size || (u.seats >= size.min && u.seats <= size.max)) &&
      (!number || u.label.toLowerCase() === number)
    );
  }

  private slots(): string[] {
    const { firstSlot, lastSlot } = this.data.view.options;
    const out: string[] = [];
    for (let m = toMinutes(firstSlot); m <= toMinutes(lastSlot); m += 30) out.push(toTime(m));
    return out.length ? out : [firstSlot];
  }
}
