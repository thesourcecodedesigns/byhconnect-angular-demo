import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { conditionText, couponState, discountText, tryCoupon } from '../../../core/data/homepage';
import { isSeated } from '../../../core/data/reference.data';
import { countOf } from '../../../core/data/app-settings';
import { today } from '../../../core/dates';
import type { Coupon, PropertyKind } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { InrPipe, inr } from '../../../ui/inr.pipe';
import { KIND_NAMES } from '../admin-labels';
import { ScheduleFieldsComponent } from './schedule-fields.component';
import { SHOW_LABELS, datesText } from './show-labels';

/** An empty box means no limit, and anything that is not a number is caught when saving. */
const optional = (text: string): number | null => (text.trim() ? Number(text) : null);
const required = (text: string): number => (text.trim() ? Number(text) : NaN);

@Component({
  selector: 'app-coupon-settings',
  imports: [
    IconComponent,
    InrPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ScheduleFieldsComponent,
  ],
  templateUrl: './coupon-settings.component.html',
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
    fieldset {
      display: flex;
      flex-wrap: wrap;
      column-gap: 1rem;
      margin: 0;
      padding: 0.25rem 1rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
    }
    legend {
      padding: 0 0.375rem;
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .code {
      letter-spacing: 0.04em;
    }
    .code-input {
      text-transform: uppercase;
    }
    .tools {
      margin: 0.25rem 0 0 -0.75rem;
      gap: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CouponSettingsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    edit: (code: unknown) => $localize`Edit ${code}:code:`,
    newCoupon: $localize`New coupon`,
    discountIn: $localize`Discount in %`,
    discountIn2: $localize`Discount in ₹`,
    saveCoupon: $localize`Save coupon`,
    createCoupon: $localize`Create coupon`,
    worksNow: $localize`Works now`,
    time: $localize`time`,
    of: (totalUses: unknown) => $localize` of ${totalUses}:totalUses:`,
    resume: $localize`Resume`,
    pause: $localize`Pause`,
  };

  protected readonly service = inject(HomepageService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('homepage'));
  protected readonly names = KIND_NAMES;
  /** Tickets are left out, because codes do not work on them. */
  protected readonly kinds = (Object.keys(KIND_NAMES) as PropertyKind[]).filter(
    (k) => !isSeated(k),
  );
  protected readonly labels = SHOW_LABELS;
  protected readonly dates = datesText;
  protected readonly discount = discountText;
  protected readonly condition = conditionText;
  protected readonly count = countOf;
  protected readonly optional = optional;
  protected readonly required = required;

  protected readonly draft = signal<Coupon | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly rows = computed(() =>
    this.service.coupons().map((c) => ({ c, state: couponState(c, today()) })),
  );
  protected readonly given = computed(() =>
    this.service.coupons().reduce((sum, c) => sum + c.given, 0),
  );

  protected readonly tryId = signal<string | null>(null);
  protected readonly tryKind = signal<PropertyKind>('stay');
  protected readonly tryAmount = signal('6000');
  protected readonly result = computed(() => {
    const c = this.service.coupons().find((x) => x.id === this.tryId());
    const amount = required(this.tryAmount());
    if (!c || !(amount > 0)) return null;
    const r = tryCoupon(c, { kind: this.tryKind(), amount, day: today(), usedByGuest: 0 });
    return 'problem' in r
      ? { good: false, text: r.problem }
      : {
          good: true,
          text: $localize`${inr(r.off)}:amount: off. The price before tax becomes ${inr(amount - r.off)}:amount2:.`,
        };
  });

  protected edit(c: Coupon | null): void {
    this.problem.set(null);
    this.draft.set(c ?? this.service.newCoupon());
  }

  protected patch(change: Partial<Coupon>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected toggleKind(kind: PropertyKind, on: boolean): void {
    const { kinds } = this.draft()!;
    this.patch({ kinds: on ? [...kinds, kind] : kinds.filter((k) => k !== kind) });
  }

  protected save(): void {
    const d = this.draft()!;
    this.problem.set(this.service.couponProblem(d));
    if (this.problem()) return;
    this.service.saveCoupon(d);
    this.draft.set(null);
    this.toast.show(
      d.id ? $localize`Coupon saved` : $localize`${d.code.trim().toUpperCase()}:code: created`,
    );
  }

  protected pause(c: Coupon): void {
    this.service.pauseCoupon(c, !c.paused);
    this.toast.show(`${c.code} ${c.paused ? $localize`works again` : $localize`is paused`}`);
  }

  protected async remove(c: Coupon): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete ${c.code}:code:?`,
      body: $localize`Nobody has used it yet. A banner that shows it is hidden until you change the banner.`,
      action: $localize`Delete coupon`,
      danger: true,
    });
    if (!ok) return;
    this.service.removeCoupon(c);
    if (this.draft()?.id === c.id) this.draft.set(null);
    this.toast.show($localize`${c.code}:code: deleted`);
  }
}
