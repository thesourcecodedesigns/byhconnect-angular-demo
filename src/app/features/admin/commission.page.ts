import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { split } from '../../core/data/fees';
import type { FeeRule, Vendor } from '../../core/models';
import { FeesService } from '../../core/services/fees.service';
import { PayoutsService } from '../../core/services/payouts.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

const EXAMPLE = 10_000;
const toRate = (text: string): number => (text.trim() ? Number(text) : NaN);

@Component({
  selector: 'app-commission-page',
  imports: [DatePipe, IconComponent, InrPipe, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Commission and tax</h1>
          <p>What Book Your Hour keeps from each payment made in the app.</p>
        </div>
      </div>
      <dl class="stats">
        @for (s of stats(); track s.label) {
          <div>
            <dt>{{ s.label }}</dt>
            <dd class="num">{{ s.value | inr }}</dd>
            <p>{{ s.hint }}</p>
          </div>
        }
      </dl>
      @if (sample()) {
        <p class="notice notice--wait">
          <app-icon name="info" />
          <span
            >These are sample rates until you decide the real ones. Ask your accountant to confirm
            the GST rate.</span
          >
        </p>
      }

      <div class="cols-main">
        <section class="panel panel--flush">
          <div class="panel-head">
            <div>
              <h2>Vendor rates</h2>
              <p class="small muted">
                Everyone pays the default of {{ fees.defaultRate() }}% unless you give them their
                own rate.
              </p>
            </div>
          </div>
          <table class="table table--cards">
            <thead>
              <tr>
                <th scope="col">Vendor</th>
                <th scope="col">Commission</th>
                <th scope="col" class="end">Earned from them</th>
                @if (canChange()) {
                  <th scope="col"><span class="sr-only">Change</span></th>
                }
              </tr>
            </thead>
            <tbody>
              @for (r of rows(); track r.v.id) {
                <tr>
                  <td>
                    @if (session.can('vendors', 'see')) {
                      <a class="link" [routerLink]="['/admin/vendors', r.v.id]">{{
                        r.v.businessName
                      }}</a>
                    } @else {
                      <strong>{{ r.v.businessName }}</strong>
                    }
                    <div class="small muted">{{ r.v.city }}</div>
                  </td>
                  <td>
                    @if (editing() === r.v.id) {
                      <form
                        class="row"
                        (submit)="$event.preventDefault(); saveVendor(r.v, own.value)"
                      >
                        <input
                          #own
                          class="rate num"
                          inputmode="decimal"
                          [value]="fees.rate(r.v.id)"
                          [attr.aria-label]="'Commission of ' + r.v.businessName + ', in percent'"
                        />
                        <button type="submit" class="btn btn--sm">Save</button>
                        <button
                          type="button"
                          class="btn btn--text btn--sm"
                          (click)="editing.set(null)"
                        >
                          Cancel
                        </button>
                      </form>
                    } @else {
                      <span class="num strong">{{ fees.rate(r.v.id) }}%</span>&ngsp;
                      @if (r.own !== null) {
                        <span class="tag tag--info">Own rate</span>
                      } @else {
                        <span class="small muted">Default</span>
                      }
                    }
                  </td>
                  <td class="end num">{{ r.earned | inr }}</td>
                  @if (canChange()) {
                    <td class="end actions">
                      @if (editing() !== r.v.id) {
                        <button
                          type="button"
                          class="btn btn--text btn--sm"
                          (click)="editing.set(r.v.id)"
                        >
                          {{ r.own === null ? 'Set own rate' : 'Change'
                          }}<span class="sr-only"> for {{ r.v.businessName }}</span>
                        </button>
                        @if (r.own !== null) {
                          <button
                            type="button"
                            class="btn btn--text btn--sm"
                            (click)="useDefault(r.v)"
                          >
                            Use default<span class="sr-only"> for {{ r.v.businessName }}</span>
                          </button>
                        }
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </section>

        <div class="stack" style="gap: 1.5rem">
          <form class="panel" (submit)="$event.preventDefault(); save()">
            <h2>Default rates</h2>
            <mat-form-field>
              <mat-label>Commission</mat-label>
              <input
                matInput
                inputmode="decimal"
                [readonly]="!canChange()"
                [value]="commission()"
                (input)="commission.set($any($event.target).value)"
              />
              <span matTextSuffix>%</span>
            </mat-form-field>
            <mat-form-field>
              <mat-label>GST on the commission</mat-label>
              <input
                matInput
                inputmode="decimal"
                [readonly]="!canChange()"
                [value]="gst()"
                (input)="gst.set($any($event.target).value)"
              />
              <span matTextSuffix>%</span>
            </mat-form-field>
            @if (problem()) {
              <p class="notice notice--bad" role="alert">
                <app-icon name="circle-alert" /><span>{{ problem() }}</span>
              </p>
            } @else {
              <div>
                <h3 class="small">When a guest pays {{ exampleAmount | inr }}</h3>
                <dl class="facts num">
                  <dt>Your commission</dt>
                  <dd>{{ example().commission | inr }}</dd>
                  <dt>GST on it</dt>
                  <dd>{{ example().gst | inr }}</dd>
                  <dt>The vendor gets</dt>
                  <dd>{{ example().net | inr }}</dd>
                </dl>
              </div>
            }
            @if (canChange()) {
              <div>
                <button type="submit" class="btn" [disabled]="!!problem() || !changed()">
                  Save rates
                </button>
              </div>
            }
            <p class="small muted">
              A new rate applies to bookings made from now on. Bookings already made keep the rate
              they were made with.
            </p>
          </form>
          <section class="panel panel--flush">
            <h2>Rate changes</h2>
            <ul class="list">
              @for (r of history(); track r.id) {
                <li>
                  <div class="grow">
                    <p>{{ describe(r) }}</p>
                    <p class="small muted">{{ r.by }}, {{ r.from | date: 'd MMM y' }}</p>
                  </div>
                </li>
              }
            </ul>
          </section>
        </div>
      </div>
    </div>
  `,
  styles: `
    @media (min-width: 80rem) {
      .actions {
        white-space: nowrap;
      }
    }
    .rate {
      width: 4.5rem;
      min-height: 2.25rem;
      padding: 0 0.625rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-sm);
      background: var(--byh-bg-surface);
      font: inherit;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommissionPage {
  protected readonly fees = inject(FeesService);
  protected readonly session = inject(SessionService);
  private readonly payouts = inject(PayoutsService);
  private readonly vendors = inject(VendorsService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('commission'));
  protected readonly exampleAmount = EXAMPLE;
  protected readonly editing = signal<string | null>(null);
  protected readonly commission = signal(String(this.fees.defaultRate()));
  protected readonly gst = signal(String(this.fees.gst()));

  protected readonly problem = computed(
    () => this.fees.problem(toRate(this.commission())) ?? this.fees.problem(toRate(this.gst())),
  );
  protected readonly changed = computed(
    () =>
      toRate(this.commission()) !== this.fees.defaultRate() ||
      toRate(this.gst()) !== this.fees.gst(),
  );
  protected readonly example = computed(() =>
    split(EXAMPLE, toRate(this.commission()), toRate(this.gst())),
  );
  /** Nobody has set the default since the sample data was made. */
  protected readonly sample = computed(
    () => this.fees.rules().filter((r) => r.scope === 'default').length === 1,
  );

  protected readonly stats = computed(() => {
    const t = this.payouts.totals();
    return [
      { label: 'Commission earned', value: t.earned, hint: 'from finished visits, before GST' },
      { label: 'Still to come', value: t.expected, hint: 'if booked visits go ahead' },
      { label: 'GST collected', value: t.gst, hint: 'to pass on to the government' },
    ];
  });

  protected readonly rows = computed(() =>
    this.vendors
      .all()
      .filter((v) => ['active', 'suspended'].includes(v.status))
      .map((v) => ({
        v,
        own: this.fees.ownRate(v.id),
        earned: this.payouts
          .balances()
          .filter((b) => b.vendor.id === v.id)
          .reduce((n, b) => n + b.sums.owed.commission + b.sums['paid-out'].commission, 0),
      }))
      .sort((a, b) => b.earned - a.earned || a.v.businessName.localeCompare(b.v.businessName)),
  );
  protected readonly history = computed(() => [...this.fees.rules()].reverse().slice(0, 10));

  protected describe(r: FeeRule): string {
    if (r.scope === 'default') return `Default commission ${r.rate}%`;
    if (r.scope === 'gst') return `GST on commission ${r.rate}%`;
    const name = this.vendors.byId(r.scope)?.businessName ?? 'A vendor';
    return r.rate === null ? `${name}, back to the default` : `${name}, ${r.rate}%`;
  }

  protected save(): void {
    if (this.problem()) return;
    this.fees.setDefault(toRate(this.commission()));
    this.fees.setGst(toRate(this.gst()));
    this.toast.show('Saved. The rates apply to bookings made from now on.');
  }

  protected saveVendor(v: Vendor, text: string): void {
    const rate = toRate(text);
    const problem = this.fees.problem(rate);
    if (problem) {
      this.toast.show(problem);
      return;
    }
    this.fees.setVendor(v.id, rate);
    this.editing.set(null);
    this.toast.show(`${v.businessName} pays ${rate}% on bookings made from now on`);
  }

  protected useDefault(v: Vendor): void {
    this.fees.setVendor(v.id, null);
    this.toast.show(`${v.businessName} is back on the default commission`);
  }
}
