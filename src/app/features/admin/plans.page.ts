import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { countOf } from '../../core/data/app-settings';
import { FEATURES, featureName } from '../../core/data/features';
import type { FeatureId, VendorPlan } from '../../core/models';
import { type PlanDraft, PlansService } from '../../core/services/plans.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { PlanActions } from './plan-actions';

/** The tiers vendors pay for, and what each one switches on. */
@Component({
  selector: 'app-plans-page',
  imports: [
    IconComponent,
    InrPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Vendor plans</h1>
          <p i18n>
            A vendor’s plan switches its features on. You can still switch one by hand on the
            vendor’s page.
          </p>
        </div>
        @if (canChange() && !draft()) {
          <button type="button" class="btn btn--accent" (click)="edit(null)" i18n>
            <app-icon name="plus" />Add a plan
          </button>
        }
      </div>
      <p class="notice notice--wait">
        <app-icon name="info" />
        <span i18n
          >These are sample plans and prices until you decide the real ones. The demo does not
          collect the monthly fee.</span
        >
      </p>

      @if (service.requests().length) {
        <section class="panel panel--flush">
          <h2 i18n>Waiting for your answer</h2>
          <ul class="list">
            @for (v of service.requests(); track v.id) {
              <li>
                <div class="grow">
                  @if (session.can('vendors', 'see')) {
                    <a class="link" [routerLink]="['/admin/vendors', v.id]">{{ v.businessName }}</a>
                  } @else {
                    <strong>{{ v.businessName }}</strong>
                  }
                  <p i18n>
                    {{ v.planRequest!.by }} asked to move from {{ service.of(v).name }} to
                    {{ service.byId(v.planRequest!.planId)?.name }}.
                  </p>
                  @for (line of actions.effect(v, v.planRequest!.planId); track line) {
                    <p class="small muted">{{ line }}</p>
                  }
                </div>
                @if (canChange()) {
                  <button type="button" class="btn btn--sm" (click)="actions.approve(v)" i18n>
                    Approve<span class="sr-only"> {{ v.businessName }}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn--danger btn--sm"
                    (click)="actions.decline(v)"
                    i18n
                  >
                    Decline<span class="sr-only"> {{ v.businessName }}</span>
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      }

      @if (draft(); as d) {
        <form class="panel" (submit)="$event.preventDefault(); save()">
          <h2>{{ d.id ? texts.edit(service.byId(d.id)?.name) : texts.newPlan }}</h2>
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input
                matInput
                maxlength="24"
                autocomplete="off"
                [value]="d.name"
                (input)="patch({ name: $any($event.target).value })"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label i18n>Price a month, before GST</mat-label>
              <span matTextPrefix>₹&nbsp;</span>
              <input
                matInput
                inputmode="numeric"
                [value]="d.price"
                (input)="setPrice($any($event.target).value)"
              />
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label i18n>Short description vendors see</mat-label>
            <input
              matInput
              maxlength="80"
              autocomplete="off"
              [value]="d.summary"
              (input)="patch({ summary: $any($event.target).value })"
            />
          </mat-form-field>
          <fieldset>
            <legend i18n>Features it switches on</legend>
            @for (f of features; track f.id) {
              <mat-checkbox
                [checked]="d.features.includes(f.id)"
                (change)="toggle(f.id, $event.checked)"
                >{{ f.name }}</mat-checkbox
              >
            }
          </fieldset>
          @if (problem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ problem() }}</span>
            </p>
          }
          @if (d.id && service.vendorsOn(d.id).length; as n) {
            <p class="small muted" i18n>
              On this plan: {{ count(n, texts.vendor) }}. New features and the new price apply at
              once.
            </p>
          }
          <div class="row">
            <button type="submit" class="btn">{{ d.id ? texts.savePlan : texts.addPlan }}</button>
            <button type="button" class="btn btn--text" (click)="draft.set(null)" i18n>
              Cancel
            </button>
          </div>
        </form>
      }

      <section class="panel panel--flush">
        <div class="panel-head">
          <h2 i18n>Plans</h2>
          <p class="num">
            <strong>{{ service.monthly() | inr }}</strong>
            <span class="small muted" i18n> a month from active vendors, before GST</span>
          </p>
        </div>
        <div
          class="table-wrap"
          tabindex="0"
          role="group"
          aria-label="Plans compared"
          i18n-aria-label
        >
          <table class="table">
            <thead>
              <tr>
                <th scope="col" i18n>Included</th>
                @for (p of service.all(); track p.id) {
                  <th scope="col" class="plan">
                    <strong>{{ p.name }}</strong>
                    <span class="num">{{
                      p.price ? texts.aMonth(p.price | inr) : texts.free
                    }}</span>
                    @if (p.isDefault) {
                      <span class="tag tag--info" i18n>New vendors start here</span>
                    }
                  </th>
                }
              </tr>
            </thead>
            <tbody>
              @for (f of features; track f.id) {
                <tr>
                  <th scope="row">{{ f.name }}</th>
                  @for (p of service.all(); track p.id) {
                    <td>
                      @if (p.features.includes(f.id)) {
                        <app-icon name="check" [size]="18" /><span class="sr-only" i18n>Yes</span>
                      } @else {
                        <span class="sr-only" i18n>No</span>
                      }
                    </td>
                  }
                </tr>
              }
              <tr>
                <th scope="row" i18n>Vendors</th>
                @for (p of service.all(); track p.id) {
                  <td class="who">
                    <span class="num strong">{{ service.vendorsOn(p.id).length }}</span>
                    <p class="small muted">{{ vendorNames(p) }}</p>
                  </td>
                }
              </tr>
              @if (canChange()) {
                <tr>
                  <th scope="row" i18n>Change</th>
                  @for (p of service.all(); track p.id) {
                    <td class="who">
                      <button type="button" class="btn btn--outline btn--sm" (click)="edit(p)" i18n>
                        Edit<span class="sr-only"> {{ p.name }}</span>
                      </button>
                      @if (!p.isDefault) {
                        <button
                          type="button"
                          class="btn btn--text btn--sm"
                          (click)="makeDefault(p)"
                          i18n
                        >
                          Start new vendors here<span class="sr-only">: {{ p.name }}</span>
                        </button>
                      }
                      @if (!service.removeProblem(p.id)) {
                        <button
                          type="button"
                          class="btn btn--danger btn--sm"
                          (click)="remove(p)"
                          i18n
                        >
                          Remove<span class="sr-only"> {{ p.name }}</span>
                        </button>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: `
    fieldset {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 13rem), 1fr));
      margin: 0;
      padding: 0.5rem 1rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
    }
    legend {
      padding: 0 0.375rem;
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .plan {
      min-width: 11rem;
      vertical-align: top;
    }
    .plan strong,
    .plan span:not(.tag) {
      display: block;
    }
    .plan strong {
      color: var(--byh-text-primary);
      font-size: var(--byh-text-xl);
    }
    .plan .tag {
      margin-top: 0.375rem;
    }
    .table-wrap {
      /* Keeps the hidden labels inside the scrolling area. */
      position: relative;
    }
    .who {
      vertical-align: top;
    }
    .who .btn--text,
    .who .btn--danger {
      display: flex;
      padding-inline: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlansPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    edit: (name: unknown) => $localize`Edit ${name}:name:`,
    newPlan: $localize`New plan`,
    vendor: $localize`vendor`,
    savePlan: $localize`Save plan`,
    addPlan: $localize`Add plan`,
    aMonth: (amount: unknown) => $localize`${amount}:amount: a month`,
    free: $localize`Free`,
  };

  protected readonly service = inject(PlansService);
  protected readonly session = inject(SessionService);
  protected readonly actions = inject(PlanActions);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly features = FEATURES;
  protected readonly count = countOf;
  protected readonly canChange = computed(() => this.session.can('plans'));
  protected readonly draft = signal<PlanDraft | null>(null);
  protected readonly problem = signal<string | null>(null);

  protected vendorNames(p: VendorPlan): string {
    return this.service
      .vendorsOn(p.id)
      .map((v) => v.businessName)
      .join(', ');
  }

  protected edit(p: VendorPlan | null): void {
    this.problem.set(null);
    this.draft.set(
      p
        ? { id: p.id, name: p.name, summary: p.summary, price: p.price, features: p.features }
        : { id: '', name: '', summary: '', price: 0, features: [] },
    );
  }

  protected patch(change: Partial<PlanDraft>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected setPrice(text: string): void {
    this.patch({ price: text.trim() ? Number(text) : NaN });
  }

  protected toggle(id: FeatureId, on: boolean): void {
    const { features } = this.draft()!;
    this.patch({ features: on ? [...features, id] : features.filter((f) => f !== id) });
  }

  protected async save(): Promise<void> {
    const d = this.draft()!;
    this.problem.set(this.service.problem(d));
    if (this.problem()) return;
    const lost = (this.service.byId(d.id)?.features ?? []).filter((f) => !d.features.includes(f));
    const vendors = d.id ? this.service.vendorsOn(d.id).length : 0;
    if (lost.length && vendors) {
      const ok = await this.confirm.ask({
        title: $localize`Take ${lost.map(featureName).join(', ')}:lost: out of ${d.name.trim()}:name:?`,
        body: $localize`${countOf(vendors, $localize`vendor`)}:vendors: on this plan will lose it at once, unless you switched it on for them by hand.`,
        action: $localize`Save plan`,
        danger: true,
      });
      if (!ok) return;
    }
    this.service.save(d);
    this.draft.set(null);
    this.toast.show(
      d.id ? $localize`${d.name.trim()}:name: saved` : $localize`${d.name.trim()}:name: added`,
    );
  }

  protected makeDefault(p: VendorPlan): void {
    this.service.setDefault(p.id);
    this.toast.show($localize`New vendors start on ${p.name}:name:`);
  }

  protected async remove(p: VendorPlan): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove the ${p.name}:name: plan?`,
      body: $localize`No vendor is on it. Requests for it are cleared.`,
      action: $localize`Remove plan`,
      danger: true,
    });
    if (!ok) return;
    this.service.remove(p.id);
    if (this.draft()?.id === p.id) this.draft.set(null);
    this.toast.show($localize`${p.name}:name: removed`);
  }
}
