import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { MockStore } from '../../core/data/mock-store';
import { tokensOff } from '../../core/data/price';
import type { TokenRules } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { TokensService } from '../../core/services/tokens.service';
import { IconComponent } from '../../ui/icon.component';
import { inr } from '../../ui/inr.pipe';

type NumberKey = Exclude<keyof TokenRules, 'on'>;

const FIELDS: { key: NumberKey; label: string; hint: string; unit: string }[] = [
  {
    key: 'perBooking',
    label: 'On each scratch card',
    hint: 'One card for every confirmed booking',
    unit: 'tokens',
  },
  {
    key: 'value',
    label: 'One token takes off',
    hint: 'Book Your Hour pays for it',
    unit: 'rupees',
  },
  {
    key: 'minBalance',
    label: 'Smallest balance to use them',
    hint: 'Below this, a guest cannot use tokens yet',
    unit: 'tokens',
  },
  {
    key: 'maxPerOrder',
    label: 'Most on one order',
    hint: 'And never more than the price',
    unit: 'tokens',
  },
  {
    key: 'validDays',
    label: 'Tokens last',
    hint: 'From the day they are earned',
    unit: 'days',
  },
];

/** The rules for tokens and scratch cards, and the balance of every guest. */
@Component({
  selector: 'app-tokens-page',
  imports: [
    DatePipe,
    IconComponent,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Tokens and scratch cards</h1>
          <p>
            Each confirmed booking gives the guest a scratch card with tokens to use on a later one.
          </p>
        </div>
      </div>
      <dl class="stats">
        @for (s of stats(); track s.label) {
          <div>
            <dt>{{ s.label }}</dt>
            <dd class="num">{{ s.value }}</dd>
            <p>{{ s.hint }}</p>
          </div>
        }
      </dl>
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>Rules</h2>
        <mat-checkbox
          [disabled]="!canChange()"
          [checked]="draft().on"
          (change)="patch({ on: $event.checked })"
          >Guests earn and use tokens</mat-checkbox
        >
        <div class="form-grid" style="align-items: start">
          @for (f of fields; track f.key) {
            <mat-form-field>
              <mat-label>{{ f.label }}</mat-label>
              <input
                matInput
                inputmode="numeric"
                maxlength="5"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="text(f.key)"
                (input)="set(f.key, $any($event.target).value)"
              />
              <span matTextSuffix>&nbsp;{{ f.unit }}</span>
              <mat-hint>{{ f.hint }}</mat-hint>
            </mat-form-field>
          }
        </div>
        @if (changed() && problem(); as why) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ why }}</span>
          </p>
        }
        @if (canChange()) {
          <div>
            <button type="submit" class="btn" [disabled]="!changed() || !!problem()">
              Save rules
            </button>
          </div>
        }
        <p class="small muted">
          New rules apply from now on. Tokens already earned keep their end date, and bookings keep
          what their tokens took off. Tokens work only on what is paid in the app. A cancelled
          booking returns the tokens used on it and takes back the ones it earned.
        </p>
      </form>
      <section class="panel panel--flush">
        <div class="panel-head">
          <h2>Guests</h2>
          <mat-form-field style="max-width: 22rem">
            <mat-label>Search by name or mobile</mat-label>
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
              <th scope="col">Guest</th>
              <th scope="col" class="end">Tokens</th>
              <th scope="col" class="end">Cards to scratch</th>
              <th scope="col">Next to end</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.guest.id) {
              <tr>
                <td>
                  @if (session.can('guests', 'see')) {
                    <a class="link" [routerLink]="['/admin/guests', r.guest.id]">{{
                      r.guest.name
                    }}</a>
                  } @else {
                    {{ r.guest.name }}
                  }
                  <div class="small muted num">{{ r.guest.phone }}</div>
                </td>
                <td class="end num strong">
                  {{ r.wallet.balance }}<span class="phone-only"> tokens</span>
                </td>
                <td class="end num">
                  {{ r.wallet.toScratch }}<span class="phone-only"> to scratch</span>
                </td>
                <td class="num">
                  @if (r.wallet.next; as n) {
                    {{ n.tokens }} on {{ n.lastDay | date: 'd MMM y' }}
                  } @else {
                    <span class="muted">None</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
        @if (!found().length) {
          <p class="empty">No guests match.</p>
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
    @media (min-width: 48rem) {
      .phone-only {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TokensPage {
  protected readonly session = inject(SessionService);
  private readonly service = inject(TokensService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);

  protected readonly fields = FIELDS;
  protected readonly canChange = computed(() => this.session.can('tokens'));
  protected readonly draft = signal<TokenRules>({ ...this.service.rules() });
  protected readonly changed = computed(() => {
    const now = this.service.rules();
    return (Object.keys(now) as (keyof TokenRules)[]).some((k) => now[k] !== this.draft()[k]);
  });
  protected readonly problem = computed(() => this.service.rulesProblem(this.draft()));
  protected readonly search = signal('');
  protected readonly limit = signal(25);

  protected readonly stats = computed(() => {
    const wallets = this.service.wallets();
    const sum = (pick: (w: (typeof wallets)[number]) => number) =>
      wallets.reduce((n, w) => n + pick(w), 0);
    const held = sum((w) => w.balance);
    const given = this.store
      .select('bookings')()
      .filter((b) => !['cancelled', 'declined', 'expired'].includes(b.status))
      .reduce((n, b) => n + tokensOff(b.price), 0);
    return [
      {
        label: 'Tokens guests hold',
        value: held.toLocaleString('en-IN'),
        hint: `worth ${inr(held * this.service.rules().value)}`,
      },
      {
        label: 'Cards to scratch',
        value: sum((w) => w.toScratch).toLocaleString('en-IN'),
        hint: 'their tokens do not count yet',
      },
      { label: 'Taken off bookings', value: inr(given), hint: 'paid for by Book Your Hour' },
    ];
  });

  protected readonly found = computed(() => {
    const words = this.search().trim().toLowerCase();
    const digits = words.replace(/\D/g, '');
    const wallets = new Map(this.service.wallets().map((w) => [w.guestId, w]));
    return this.store
      .select('guests')()
      .flatMap((guest) => {
        const wallet = wallets.get(guest.id);
        return wallet && !guest.deletedAt ? [{ guest, wallet }] : [];
      })
      .filter(
        ({ guest: g }) =>
          g.name.toLowerCase().includes(words) ||
          (digits.length >= 4 && g.phone.replace(/\D/g, '').includes(digits)),
      )
      .sort((a, b) => b.wallet.balance - a.wallet.balance);
  });
  protected readonly rows = computed(() => this.found().slice(0, this.limit()));

  protected text(key: NumberKey): string {
    const n = this.draft()[key];
    return Number.isNaN(n) ? '' : String(n);
  }

  protected patch(change: Partial<TokenRules>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected set(key: NumberKey, value: string): void {
    this.patch({ [key]: value.trim() ? Number(value) : NaN });
  }

  protected find(text: string): void {
    this.search.set(text);
    this.limit.set(25);
  }

  protected save(): void {
    this.toast.show(
      this.service.setRules(this.draft()) ?? 'Saved. The new rules apply from now on.',
    );
  }
}
