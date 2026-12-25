import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { term } from '../../../core/data/terms';
import { STAY_CHARGES, countOf, policyText } from '../../../core/data/app-settings';
import type { CancellationPolicy, PropertyKind, StayCharge } from '../../../core/models';
import { SessionService } from '../../../core/services/session.service';
import { SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';
import { IconComponent } from '../../../ui/icon.component';
import { TermPipe } from '../../../ui/term.pipe';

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
    TermPipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ isNew() ? texts.addAPolicy : texts.change(original()!.name) }}</h2>
        <mat-form-field>
          <mat-label i18n>Name</mat-label>
          <input
            matInput
            maxlength="30"
            autocomplete="off"
            [value]="d.name"
            (input)="edit({ name: $any($event.target).value })"
          />
        </mat-form-field>
        <h3 i18n>Stays</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Free until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.stayHours"
              (input)="number('stayHours', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Half charged until (0 for none)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              [value]="d.stayHalfHours"
              (input)="number('stayHalfHours', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>After that</mat-label>
            <mat-select [value]="d.stayCharge" (valueChange)="edit({ stayCharge: $event })">
              @for (c of charges; track c) {
                <mat-option [value]="c">{{ chargeText[c] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>
        <h3 i18n>Restaurants and cafés</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Free until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.tableHours"
              (input)="number('tableHours', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Free until, when booked later</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.tableLateHours"
              (input)="number('tableLateHours', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;hours</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Half the hold back until (0 for none)</mat-label>
            <input
              matInput
              type="number"
              min="0"
              [value]="d.tableHalfHours"
              (input)="number('tableHalfHours', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;hours</span>
          </mat-form-field>
        </div>
        <h3 i18n>Halls</h3>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>Free until</mat-label>
            <input
              matInput
              type="number"
              min="2"
              [value]="d.hallDays"
              (input)="number('hallDays', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;days</span>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Half the advance back until</mat-label>
            <input
              matInput
              type="number"
              min="1"
              [value]="d.hallHalfDays"
              (input)="number('hallHalfDays', $any($event.target).value)"
            />
            <span matTextSuffix i18n>&nbsp;days</span>
          </mat-form-field>
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        } @else {
          <div>
            <h3 i18n>What guests read</h3>
            <dl class="facts">
              @for (k of kinds; track k.id) {
                <dt>{{ k.label }}</dt>
                <dd>{{ text(d, k.id) }}</dd>
              }
            </dl>
          </div>
        }
        <p class="small muted">
          <ng-container i18n
            >Bookings already made keep the policy they were made with.</ng-container
          >
          @if (!isNew() && used(d.id); as n) {
            <ng-container i18n
              >{{ count(n, texts.listing) }} {{ n === 1 ? texts.uses : texts.use }} this
              policy.</ng-container
            >
          }
        </p>
        <div class="row">
          <button type="submit" class="btn" [disabled]="!!problem()">
            {{ isNew() ? texts.addPolicy : texts.savePolicy }}
          </button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)" i18n>Cancel</button>
        </div>
      </form>
    } @else {
      <section class="panel panel--flush">
        <div class="panel-head">
          <div>
            <h2 i18n>Cancellation policies</h2>
            <p class="small muted" i18n>Vendors choose one of these for each property.</p>
          </div>
          @if (canChange()) {
            <button type="button" class="btn btn--outline btn--sm" (click)="add()" i18n>
              <app-icon name="plus" [size]="16" />Add a policy
            </button>
          }
        </div>
        <ul class="list">
          @for (p of service.policies(); track p.id) {
            <li>
              <div class="grow rule">
                <h3>{{ p.name | term }}</h3>
                <dl class="facts small">
                  @for (k of kinds; track k.id) {
                    <dt>{{ k.label }}</dt>
                    <dd>{{ text(p, k.id) }}</dd>
                  }
                </dl>
                <p class="small muted" i18n>Used by {{ count(used(p.id), texts.listing) }}</p>
              </div>
              <mat-slide-toggle
                [checked]="p.on"
                [disabled]="!canChange()"
                [aria-label]="texts.offerToVendors(p.name | term)"
                (change)="setOn(p, $event.checked); $event.source.checked = isOn(p.id)"
                >{{ p.on ? texts.onText : texts.off }}</mat-slide-toggle
              >
              @if (canChange()) {
                <button type="button" class="btn btn--text btn--sm" (click)="draft.set(p)" i18n>
                  Change<span class="sr-only"> {{ p.name | term }}</span>
                </button>
              }
            </li>
          }
        </ul>
      </section>
      <p class="small muted" style="margin-top: 1rem" i18n>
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    addAPolicy: $localize`Add a policy`,
    change: (name: unknown) => $localize`Change ${name}:name:`,
    listing: $localize`listing`,
    uses: $localize`uses`,
    use: $localize`use`,
    addPolicy: $localize`Add policy`,
    savePolicy: $localize`Save policy`,
    offerToVendors: (name: string) => $localize`Offer ${term(name)}:name: to vendors`,
    onText: $localize`On`,
    off: $localize`Off`,
  };

  protected readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly kinds: { id: PropertyKind; label: string }[] = [
    { id: 'stay', label: $localize`Stays` },
    { id: 'restaurant', label: $localize`Tables` },
    { id: 'hall', label: $localize`Halls` },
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
    this.toast.show(
      $localize`${name.trim()}:name: saved. It applies to bookings made from now on.`,
    );
  }

  protected setOn(p: CancellationPolicy, on: boolean): void {
    this.toast.show(
      this.service.setPolicyOn(p.id, on) ??
        $localize`Vendors ${on ? $localize`can` : $localize`can no longer`}:word: choose ${term(p.name)}:name:`,
    );
  }
}
