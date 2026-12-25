import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FEATURES } from '../../core/data/features';
import type { VendorPlan } from '../../core/models';
import { PlansService } from '../../core/services/plans.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';

/** What the vendor's plan includes, and the others they can ask for. */
@Component({
  selector: 'app-plan-page',
  imports: [IconComponent, InrPipe],
  template: `
    @if (vendor(); as v) {
      <div class="page">
        <div class="page-head">
          <div>
            <h1 i18n>Plan</h1>
            <p i18n>
              {{ v.businessName }} is on the {{ plan()!.name }} plan. It covers all your properties.
            </p>
          </div>
        </div>
        @if (asked(); as p) {
          <div class="notice notice--wait">
            <app-icon name="clock" />
            <div class="row row--between">
              <span i18n
                >{{ v.planRequest!.by }} asked for the {{ p.name }} plan. Book Your Hour will answer
                in Notices.</span
              >
              @if (mayAsk()) {
                <button type="button" class="btn btn--outline btn--sm" (click)="withdraw()" i18n>
                  Withdraw request
                </button>
              }
            </div>
          </div>
        }
        @if (changed().length) {
          <section class="panel">
            <h2 i18n>Changed for you by Book Your Hour</h2>
            <ul class="stack">
              @for (c of changed(); track c.name) {
                <li i18n>{{ c.name }} is {{ c.on ? texts.onAlthoughYourPlan : texts.off }}.</li>
              }
            </ul>
          </section>
        }
        <div class="plans">
          @for (p of service.all(); track p.id) {
            <section class="panel" [class.current]="p.id === plan()!.id">
              <div class="row row--between">
                <h2>{{ p.name }}</h2>
                @if (p.id === plan()!.id) {
                  <span class="tag tag--good" i18n>Your plan</span>
                }
              </div>
              <p>
                <strong class="price num">{{ p.price ? (p.price | inr) : texts.free }}</strong>
                @if (p.price) {
                  <span class="small muted" i18n> a month, plus GST</span>
                }
              </p>
              <p class="muted">{{ p.summary }}</p>
              <ul class="stack">
                @for (f of features(); track f.id) {
                  <li class="feature" [class.muted]="!p.features.includes(f.id)">
                    <app-icon [name]="p.features.includes(f.id) ? 'check' : 'minus'" [size]="18" />
                    <span
                      >{{ f.name
                      }}<span class="sr-only">{{
                        p.features.includes(f.id) ? texts.included : texts.notIncluded
                      }}</span></span
                    >
                  </li>
                }
              </ul>
              @if (mayAsk() && !asked() && p.id !== plan()!.id) {
                <button type="button" class="btn btn--outline" (click)="ask(p)" i18n>
                  Ask for {{ p.name }}
                </button>
              }
            </section>
          }
        </div>
        <p class="small muted">
          @if (mayAsk()) {
            <ng-container i18n>Nothing changes until Book Your Hour agrees.</ng-container>
          } @else {
            <ng-container i18n
              >Only the owner of the business, {{ v.ownerName }}, can ask for another
              plan.</ng-container
            >
          }
        </p>
      </div>
    }
  `,
  styles: `
    .plans {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
    }
    .current {
      border-color: var(--byh-bg-dark);
      box-shadow: inset 0 0 0 1px var(--byh-bg-dark);
    }
    .price {
      font-size: var(--byh-text-3xl);
    }
    .feature {
      display: flex;
      gap: 0.625rem;
      align-items: center;
    }
    .plans .btn {
      justify-self: start;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    onAlthoughYourPlan: $localize`on, although your plan does not include it`,
    off: $localize`off`,
    free: $localize`Free`,
    included: $localize`, included`,
    notIncluded: $localize`, not included`,
  };

  protected readonly service = inject(PlansService);
  private readonly session = inject(SessionService);
  private readonly vendors = inject(VendorsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly vendor = this.session.vendor;
  protected readonly plan = computed(() => {
    const v = this.vendor();
    return v && this.service.of(v);
  });
  protected readonly mayAsk = computed(() => this.service.mayRequest());
  protected readonly asked = computed(() => {
    const request = this.vendor()?.planRequest;
    return request ? this.service.byId(request.planId) : undefined;
  });
  /** Features that suit what the business lists. */
  protected readonly features = computed(() => {
    const id = this.vendor()?.id;
    const kinds = new Set([
      ...(this.vendor()?.kinds ?? []),
      ...(id ? this.vendors.propertiesOf(id).map((p) => p.kind) : []),
    ]);
    return FEATURES.filter((f) => !f.kinds || f.kinds.some((k) => kinds.has(k)));
  });
  protected readonly changed = computed(() => {
    const v = this.vendor();
    const included = this.plan()?.features;
    if (!v || !included) return [];
    return this.features()
      .map((f) => ({ name: f.name, on: this.vendors.hasFeature(v, f.id), id: f.id }))
      .filter((f) => f.on !== included.includes(f.id));
  });

  protected async ask(p: VendorPlan): Promise<void> {
    const v = this.vendor()!;
    const lost = this.features().filter(
      (f) => this.vendors.hasFeature(v, f.id) && !p.features.includes(f.id),
    );
    if (lost.length) {
      const ok = await this.confirm.ask({
        title: $localize`Ask for the ${p.name}:name: plan?`,
        body: $localize`Once Book Your Hour agrees, you lose ${lost.map((f) => f.name).join(', ')}:lost:.`,
        action: $localize`Ask for ${p.name}:name:`,
      });
      if (!ok) return;
    }
    this.service.request(p.id);
    this.toast.show($localize`Request sent to Book Your Hour`);
  }

  protected withdraw(): void {
    this.service.withdrawRequest();
    this.toast.show($localize`Request withdrawn`);
  }
}
