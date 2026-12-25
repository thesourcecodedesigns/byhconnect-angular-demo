import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import type { Vendor } from '../../core/models';
import { PlansService } from '../../core/services/plans.service';
import { InrPipe } from '../../ui/inr.pipe';
import { PlanActions } from './plan-actions';

/** The plan of one vendor, with the request they made. */
@Component({
  selector: 'app-vendor-plan',
  imports: [DatePipe, InrPipe, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 i18n>Plan</h2>
    <p>
      <strong>{{ plan().name }}</strong>,
      {{ plan().price ? texts.aMonth(plan().price | inr) : texts.free }}
      <span class="small muted" i18n>since {{ vendor().planSince | date: 'd MMM y' }}</span>
    </p>
    @if (asked(); as p) {
      <div class="notice notice--wait">
        <div class="stack">
          <p i18n>{{ vendor().planRequest!.by }} asked for the {{ p.name }} plan.</p>
          @for (line of actions.effect(vendor(), p.id); track line) {
            <p class="small">{{ line }}</p>
          }
          @if (actions.allowed()) {
            <div class="row">
              <button type="button" class="btn btn--sm" (click)="actions.approve(vendor())" i18n>
                Approve
              </button>
              <button
                type="button"
                class="btn btn--danger btn--sm"
                (click)="actions.decline(vendor())"
                i18n
              >
                Decline
              </button>
            </div>
          }
        </div>
      </div>
    }
    @if (actions.allowed()) {
      <mat-form-field>
        <mat-label i18n>Move to</mat-label>
        <mat-select [value]="next()" (valueChange)="next.set($event)">
          @for (p of plans.all(); track p.id) {
            <mat-option [value]="p.id">{{ p.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (next() !== plan().id) {
        <div class="small stack">
          @for (line of actions.effect(vendor(), next()); track line) {
            <p>{{ line }}</p>
          }
          <p class="muted" i18n>Switches you changed by hand go back to what the plan includes.</p>
        </div>
        <button type="button" class="btn" (click)="actions.assign(vendor(), next())" i18n>
          Change plan
        </button>
      }
    }
  `,
  host: { class: 'panel' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorPlanComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    aMonth: (amount: unknown) => $localize`${amount}:amount: a month`,
    free: $localize`free`,
  };

  readonly vendor = input.required<Vendor>();

  protected readonly plans = inject(PlansService);
  protected readonly actions = inject(PlanActions);

  protected readonly plan = computed(() => this.plans.of(this.vendor()));
  protected readonly next = linkedSignal(() => this.plan().id);
  protected readonly asked = computed(() => {
    const { status, planRequest } = this.vendor();
    return status === 'active' && planRequest ? this.plans.byId(planRequest.planId) : undefined;
  });
}
