import { Injectable, computed, inject } from '@angular/core';

import { featureName } from '../../core/data/features';
import { planChange } from '../../core/data/plans';
import type { FeatureId, Vendor } from '../../core/models';
import { PlansService } from '../../core/services/plans.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';

const names = (ids: FeatureId[]): string => ids.map(featureName).join(', ');

/** Moves a vendor between plans, and answers what vendors asked for. */
@Injectable({ providedIn: 'root' })
export class PlanActions {
  private readonly plans = inject(PlansService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly allowed = computed(() => this.session.can('plans'));

  /** What the move switches, in words. */
  effect(v: Vendor, planId: string): string[] {
    const plan = this.plans.byId(planId);
    if (!plan) return [];
    const { on, off } = planChange(v, this.plans.all(), plan);
    return [
      ...(on.length ? [`Turns on: ${names(on)}.`] : []),
      ...(off.length ? [`Turns off: ${names(off)}.`] : []),
      ...(on.length || off.length ? [] : ['No features change.']),
    ];
  }

  assign(v: Vendor, planId: string): void {
    this.plans.assign(v.id, planId);
    this.toast.show(`${v.businessName} is on the ${this.plans.byId(planId)!.name} plan`);
  }

  approve(v: Vendor): void {
    if (v.planRequest) this.assign(v, v.planRequest.planId);
  }

  async decline(v: Vendor): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Decline the plan request of ${v.businessName}?`,
      body: `They stay on the ${this.plans.of(v).name} plan and get a notice with your reason.`,
      action: 'Decline request',
      danger: true,
      reasonLabel: 'Reason, shown to the vendor',
    });
    if (!reason) return;
    this.plans.decline(v.id, reason);
    this.toast.show('Request declined');
  }
}
