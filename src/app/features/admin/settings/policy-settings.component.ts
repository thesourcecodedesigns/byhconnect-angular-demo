import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { STAY_CHARGES, countOf, policyText } from '../../../core/data/app-settings';
import type { CancellationPolicy, PropertyKind, StayCharge } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';

type NumberKey =
  | 'stayHours'
  | 'stayHalfHours'
  | 'tableHours'
  | 'tableLateHours'
  | 'tableHalfHours'
  | 'hallDays'
  | 'hallHalfDays';

@Component({
  selector: 'app-policy-settings',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ isNew() ? 'Add a policy' : 'Change ' + original()!.name }}</h2>
        <mat-form-field>
          <mat-label>Name</mat-label>
          <input
            matInput
            maxlength="30"
            autocomplete="off"
            [value]="d.name"
            (input)="edit({ name: $any($event.target).value })"
          />
        </mat-form-field>
        <h3>Stays</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Free until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.stayHours"
              (input)="number('stayHours', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Half charged until (0 for none)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              [value]="d.stayHalfHours"
              (input)="number('stayHalfHours', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>After that</mat-label>
            <mat-select [value]="d.stayCharge" (valueChange)="edit({ stayCharge: $event })">
              @for (c of charges; track c) {
                <mat-option [value]="c">{{ chargeText[c] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <h3>Restaurants and cafés</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Free until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.tableHours"
              (input)="number('tableHours', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Free until, when booked later</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.tableLateHours"
              (input)="number('tableLateHours', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Half the hold back until (0 for none)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              [value]="d.tableHalfHours"
              (input)="number('tableHalfHours', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;hours</span>
          </mat-form-field>
        </div>
        <h3>Halls</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Free until</mat-label>
            <input
              matInput
              type="number"
              min="2"
              [value]="d.hallDays"
              (input)="number('hallDays', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;days</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Half the advance back until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.hallHalfDays"
              (input)="number('hallHalfDays', $any($event.target).value)"
            />
            <span matTextSuffix>&nbsp;days</span>
          </mat-form-field>
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        } @else {
          <div>
            <h3>What guests read</h3>
            <dl class="facts">
              @for (k of kinds; track k.id) {
                <dt>{{ k.label }}</dt>
                <dd>{{ text(d, k.id) }}</dd>
              }
            </dl>
          </div>
        }
        <p class="small muted">
          Bookings already made keep the policy they were made with.
          @if (!isNew() && used(d.id); as n) {
            {{ count(n, 'listing') }} {{ n === 1 ? 'uses' : 'use' }} this policy.
          }
        </p>
        <div class="row">
          <button type="submit" class="btn" [disabled]="!!problem()">
            {{ isNew() ? 'Add policy' : 'Save policy' }}
          </button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)">Cancel</button>
        </div>
      </form>
    } @else {
      <section class="panel panel--flush">
        <div class="panel-head">
          <div>
            <h2>Cancellation policies</h2>
            <p class="small muted">Vendors choose one of these for each property.</p>
          </div>
          @if (canChange()) {
            <button type="button" class="btn btn--outline btn--sm" (click)="add()">
              <app-icon name="plus" [size]="16" />Add a policy
            </button>
          }
        </div>
        <ul class="list">
          @for (p of service.policies(); track p.id) {
            <li>
              <div class="grow rule">
                <h3>{{ p.name }}</h3>
                <dl class="facts small">
                  @for (k of kinds; track k.id) {
                    <dt>{{ k.label }}</dt>
                    <dd>{{ text(p, k.id) }}</dd>
                  }
                </dl>
                <p class="small muted">Used by {{ count(used(p.id), 'listing') }}</p>
              </div>
              <mat-slide-toggle
                [checked]="p.on"
                [disabled]="!canChange()"
                [aria-label]="'Offer ' + p.name + ' to vendors'"
                (change)="setOn(p, $event.checked); $event.source.checked = isOn(p.id)"
                >{{ p.on ? 'On' : 'Off' }}</mat-slide-toggle
              >
              @if (canChange()) {
                <button type="button" class="btn btn--text btn--sm" (click)="draft.set(p)">
                  Change<span class="sr-only"> {{ p.name }}</span>
                </button>
              }
            </li>
          }
        </ul>
      </section>
      <p class="small muted" style="margin-top: 1rem">
        Switching a policy off stops vendors choosing it. Listings that already use it keep it.
      </p>
    }
  `,
  styles: `
    @media (max-width: 47.99rem) {
      .rule {
        flex-basis: 100%;
      }
      .rule .facts {
        grid-template-columns: 4rem minmax(0, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicySettingsComponent {
  protected readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly kinds: { id: PropertyKind; label: string }[] = [
    { id: 'stay', label: 'Stays' },
    { id: 'restaurant', label: 'Tables' },
    { id: 'hall', label: 'Halls' },
  ];
  protected readonly charges = Object.keys(STAY_CHARGES) as StayCharge[];
  protected readonly chargeText = STAY_CHARGES;
  protected readonly count = countOf;

  /** The policy being added or changed, or null while the form is closed. */
  protected readonly draft = signal<CancellationPolicy | null>(null);
  protected readonly original = computed(() =>
    this.service.policies().find((p) => p.id === this.draft()?.id),
  );
  protected readonly isNew = computed(() => !this.original());
  protected readonly problem = computed(() =>
    this.draft() ? this.service.policyProblem(this.draft()!) : null,
  );

  protected text(p: CancellationPolicy, kind: PropertyKind): string {
    return policyText(p, kind, this.service.all().tableHold, this.service.tickets());
  }

  protected used(id: string): number {
    return this.service.listingsWithPolicy(id);
  }

  protected isOn(id: string): boolean {
    return this.service.policies().find((p) => p.id === id)!.on;
  }

  protected add(): void {
    this.draft.set(this.service.newPolicy());
  }

  protected edit(patch: Partial<CancellationPolicy>): void {
    this.draft.update((d) => ({ ...d!, ...patch }));
  }

  protected number(key: NumberKey, value: string): void {
    this.edit({ [key]: value.trim() ? Number(value) : NaN });
  }

  protected save(): void {
    const { name } = this.draft()!;
    if (this.service.savePolicy(this.draft()!)) return;
    this.draft.set(null);
    this.toast.show(`${name.trim()} saved. It applies to bookings made from now on.`);
  }

  protected setOn(p: CancellationPolicy, on: boolean): void {
    this.toast.show(
      this.service.setPolicyOn(p.id, on) ??
        `Vendors ${on ? 'can' : 'can no longer'} choose ${p.name}`,
    );
  }
}
