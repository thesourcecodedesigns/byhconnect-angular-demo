import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { type GuestRow, GuestsService } from '../../core/services/guests.service';
import { InrPipe } from '../../ui/inr.pipe';

type Tab = 'all' | 'check' | 'blocked';

/** Everyone with a guest account, so misuse can be found and stopped. */
@Component({
  selector: 'app-guests-page',
  imports: [DatePipe, InrPipe, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Guests</h1>
          <p i18n>
            People who book in the guest app. “Worth a look” lists guests with more than one
            no-show, a complaint from a vendor, or a review that was reported or hidden.
          </p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row" role="group" aria-label="Show" i18n-aria-label>
            @for (t of tabs(); track t.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="tab() === t.id"
                (click)="show(t.id)"
              >
                {{ t.label }} <span class="num">{{ t.count }}</span>
              </button>
            }
          </div>
          <mat-form-field class="search">
            <mat-label i18n>Search by name, mobile or email</mat-label>
            <input
              matInput
              type="search"
              [value]="search()"
              (input)="find($any($event.target).value)"
            />
          </mat-form-field>
        </div>
        <table class="table table--cards">
          <thead>
            <tr>
              <th scope="col" i18n>Guest</th>
              <th scope="col" i18n>Joined</th>
              <th scope="col" class="end" i18n>Bookings</th>
              <th scope="col" class="end" i18n>Paid in the app</th>
              <th scope="col" i18n>Account</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.guest.id) {
              <tr>
                <td>
                  <a class="link" [routerLink]="['/admin/guests', r.guest.id]">{{
                    r.guest.name
                  }}</a>
                  <div class="small muted num">{{ r.guest.phone }}, {{ r.guest.city }}</div>
                </td>
                <td class="num">{{ r.guest.joinedAt | date: 'd MMM y' }}</td>
                <td class="end num">
                  {{ r.bookings.length }}<span class="phone-only" i18n> bookings</span>
                </td>
                <td class="end num">{{ r.spent | inr }}</td>
                <td>
                  @if (r.guest.blocked) {
                    <span class="tag tag--bad" i18n>Blocked</span>
                  } @else if (r.signs.length) {
                    <span class="tag tag--wait">{{ r.signs.join(', ') }}</span>
                  } @else {
                    <span class="muted" i18n>Active</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
        @if (!found().length) {
          <p class="empty" i18n>No guests match.</p>
        }
        @if (found().length > rows().length) {
          <div class="row" style="padding: 1rem 1.25rem">
            <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)" i18n>
              Show more ({{ found().length - rows().length }} left)
            </button>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .search {
      max-width: 22rem;
    }
    @media (min-width: 48rem) {
      .phone-only {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuestsPage {
  private readonly service = inject(GuestsService);
  protected readonly tab = signal<Tab>('all');
  protected readonly search = signal('');
  protected readonly limit = signal(25);

  private readonly lists = computed<Record<Tab, GuestRow[]>>(() => ({
    all: this.service.rows().filter((r) => !r.guest.deletedAt),
    check: this.service.toCheck(),
    blocked: this.service.rows().filter((r) => r.guest.blocked),
  }));
  protected readonly tabs = computed(() =>
    (
      [
        ['all', $localize`All guests`],
        ['check', $localize`Worth a look`],
        ['blocked', $localize`Blocked`],
      ] as [Tab, string][]
    ).map(([id, label]) => ({ id, label, count: this.lists()[id].length })),
  );
  protected readonly found = computed(() => {
    const words = this.search().trim().toLowerCase();
    const digits = words.replace(/\D/g, '');
    return this.lists()
      [this.tab()].filter(
        ({ guest: g }) =>
          `${g.name} ${g.email}`.toLowerCase().includes(words) ||
          (digits.length >= 4 && g.phone.replace(/\D/g, '').includes(digits)),
      )
      .sort((a, b) => a.guest.name.localeCompare(b.guest.name));
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected show(tab: Tab): void {
    this.tab.set(tab);
    this.limit.set(25);
  }

  protected find(text: string): void {
    this.search.set(text);
    this.limit.set(25);
  }
}
