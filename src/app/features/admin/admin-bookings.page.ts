import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';

import { today } from '../../core/dates';
import type { Booking, BookingKind } from '../../core/models';
import { AdminBookingsService } from '../../core/services/admin-bookings.service';
import { BookingsService } from '../../core/services/bookings.service';
import { DisputesService } from '../../core/services/disputes.service';
import { SessionService } from '../../core/services/session.service';
import { VendorsService } from '../../core/services/vendors.service';
import { BookingWhenPipe } from '../../ui/booking-text';
import { InrPipe } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';

type When = 'all' | 'today' | 'next' | 'past';

const GROUPS: { id: string; label: string; statuses: Booking['status'][] }[] = [
  { id: 'waiting', label: 'Waiting', statuses: ['awaiting', 'awaiting-payment'] },
  { id: 'confirmed', label: 'Confirmed', statuses: ['confirmed'] },
  { id: 'arrived', label: 'Guest is there', statuses: ['checked-in'] },
  { id: 'finished', label: 'Finished', statuses: ['completed'] },
  { id: 'no-show', label: 'No-show', statuses: ['no-show'] },
  { id: 'off', label: 'Cancelled', statuses: ['cancelled', 'declined', 'expired'] },
];

@Component({
  selector: 'app-admin-bookings-page',
  imports: [
    BookingWhenPipe,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    StatusTagComponent,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>All bookings</h1>
          <p>
            Rooms, tables, spaces and tickets across every vendor. Open one to correct or cancel it.
          </p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="filters">
            <mat-form-field class="search">
              <mat-label>Search by guest, mobile, code or property</mat-label>
              <input
                matInput
                type="search"
                [value]="search()"
                (input)="search.set($any($event.target).value); limit.set(25)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Vendor</mat-label>
              <mat-select [value]="vendorId()" (valueChange)="vendorId.set($event); limit.set(25)">
                <mat-option value="">All vendors</mat-option>
                @for (v of vendorList(); track v.id) {
                  <mat-option [value]="v.id">{{ v.businessName }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>What was booked</mat-label>
              <mat-select [value]="kind()" (valueChange)="kind.set($event); limit.set(25)">
                <mat-option value="">Everything</mat-option>
                @for (k of kinds; track k.id) {
                  <mat-option [value]="k.id">{{ k.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>When</mat-label>
              <mat-select [value]="when()" (valueChange)="when.set($event); limit.set(25)">
                <mat-option value="all">Any date</mat-option>
                <mat-option value="today">Today</mat-option>
                <mat-option value="next">Later than today</mat-option>
                <mat-option value="past">Before today</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
          <div class="row" role="group" aria-label="Status">
            <button type="button" class="chip" [attr.aria-pressed]="!group()" (click)="show('')">
              All <span class="num">{{ matches().length }}</span>
            </button>
            @for (g of groups(); track g.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="group() === g.id"
                (click)="show(g.id)"
              >
                {{ g.label }} <span class="num">{{ g.count }}</span>
              </button>
            }
          </div>
        </div>
        <table class="table table--cards">
          <thead>
            <tr>
              <th scope="col">Guest</th>
              <th scope="col">Property</th>
              <th scope="col">Visit</th>
              <th scope="col">Status</th>
              <th scope="col" class="end">Amount</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.booking.id) {
              <tr>
                <td>
                  <a class="link" [routerLink]="['/admin/bookings', r.booking.id]">{{
                    r.booking.guestName
                  }}</a>
                  <div class="small muted num">{{ r.booking.code }}</div>
                </td>
                <td>
                  {{ r.property.name }}
                  <div class="small muted">{{ r.vendor.businessName }}</div>
                </td>
                <td>
                  {{ r.booking | bookingWhen }}
                  <div class="small muted">{{ bookings.unitName(r.booking) }}</div>
                </td>
                <td>
                  <app-status-tag
                    [status]="r.booking.status"
                    [kind]="r.booking.kind"
                    viewer="platform"
                  />
                  @if (openCases().has(r.booking.id)) {
                    <span class="tag tag--bad">Open case</span>
                  }
                </td>
                <td class="end num strong">{{ r.booking.amount | inr }}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (!rows().length) {
          <p class="empty">No bookings match.</p>
        }
        @if (found().length > rows().length) {
          <div class="row" style="padding: 1rem 1.25rem">
            <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)">
              Show more ({{ found().length - rows().length }} left)
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .filters {
      flex: 1 1 100%;
      display: grid;
      gap: 0.75rem;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
    }
    @media (min-width: 64rem) {
      .search {
        grid-column: span 2;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBookingsPage {
  /** Set by a link from a vendor's page. */
  readonly vendor = input<string>();

  private readonly service = inject(AdminBookingsService);
  private readonly vendors = inject(VendorsService);
  private readonly disputes = inject(DisputesService);
  private readonly session = inject(SessionService);
  protected readonly bookings = inject(BookingsService);

  protected readonly kinds: { id: BookingKind; label: string }[] = [
    { id: 'stay', label: 'Rooms' },
    { id: 'table', label: 'Tables' },
    { id: 'space', label: 'Hall spaces' },
    { id: 'ticket', label: 'Tickets' },
  ];
  protected readonly search = signal('');
  protected readonly vendorId = linkedSignal(() => this.vendor() ?? '');
  protected readonly kind = signal<BookingKind | ''>('');
  protected readonly when = signal<When>('all');
  protected readonly group = signal('');
  protected readonly limit = signal(25);

  protected readonly vendorList = computed(() =>
    this.vendors
      .all()
      .filter((v) => this.vendors.propertiesOf(v.id).length)
      .sort((a, b) => a.businessName.localeCompare(b.businessName)),
  );
  protected readonly openCases = computed(
    () =>
      new Set(
        this.session.can('disputes', 'see') ? this.disputes.open().map((d) => d.bookingId) : [],
      ),
  );

  /** Everything but the status filter, so that the chips can show their counts. */
  protected readonly matches = computed(() => {
    const words = this.search().trim().toLowerCase();
    const digits = words.replace(/\D/g, '');
    const day = today();
    const inTime: Record<When, (b: Booking) => boolean> = {
      all: () => true,
      today: (b) => b.start === day || (b.kind === 'stay' && b.start < day && b.end >= day),
      next: (b) => b.start > day,
      past: (b) => (b.kind === 'stay' ? b.end : b.start) < day,
    };
    return this.service.all().filter(({ booking: b, property, vendor }) => {
      const text = `${b.guestName} ${b.code} ${property.name} ${vendor.businessName}`.toLowerCase();
      return (
        (!this.vendorId() || vendor.id === this.vendorId()) &&
        (!this.kind() || b.kind === this.kind()) &&
        inTime[this.when()](b) &&
        (text.includes(words) ||
          (digits.length >= 4 && b.guestPhone.replace(/\D/g, '').includes(digits)))
      );
    });
  });
  protected readonly groups = computed(() =>
    GROUPS.map((g) => ({
      ...g,
      count: this.matches().filter((r) => g.statuses.includes(r.booking.status)).length,
    })),
  );
  protected readonly found = computed(() => {
    const group = GROUPS.find((g) => g.id === this.group());
    return this.matches().filter((r) => !group || group.statuses.includes(r.booking.status));
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected show(group: string): void {
    this.group.set(group);
    this.limit.set(25);
  }
}
