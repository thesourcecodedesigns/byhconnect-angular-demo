import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { SessionService } from '../../../core/services/session.service';
import { type Limits, SettingsService } from '../../../core/services/settings.service';
import { ToastService } from '../../../core/services/toast.service';

const FIELDS: { key: keyof Limits; label: string; hint: string; unit: string }[] = [
  {
    key: 'tableHold',
    label: $localize`Table hold`,
    hint: $localize`For each table booking, until a restaurant sets its own`,
    unit: $localize`rupees`,
  },
  {
    key: 'acceptHours',
    label: $localize`Time to accept a request`,
    hint: $localize`After this, an unanswered request expires`,
    unit: $localize`hours`,
  },
  {
    key: 'payHours',
    label: $localize`Time for the guest to pay`,
    hint: $localize`Starts when the vendor accepts, until a hotel sets its own`,
    unit: $localize`hours`,
  },
  {
    key: 'alertDays',
    label: $localize`Document alerts`,
    hint: $localize`Before a licence or lease ends`,
    unit: $localize`days`,
  },
];

@Component({
  selector: 'app-limit-settings',
  imports: [MatFormFieldModule, MatInputModule],
  template: `
    <form class="panel" (submit)="$event.preventDefault(); save()">
      <h2 i18n>Amounts and time limits</h2>
      <div class="form-grid">
        @for (f of fields; track f.key) {
          <div>
            <mat-form-field>
              <mat-label>{{ f.label }}</mat-label>
              <input
                matInput
                inputmode="numeric"
                maxlength="5"
                autocomplete="off"
                [readonly]="!canChange()"
                [value]="draft()[f.key]"
                [attr.aria-invalid]="!!problem(f.key)"
                [attr.aria-describedby]="'about-' + f.key"
                (input)="set(f.key, $any($event.target).value)"
              />
              <span matTextSuffix>&nbsp;{{ f.unit }}</span>
            </mat-form-field>
            <p class="small" [id]="'about-' + f.key" [class.bad]="problem(f.key)">
              {{ problem(f.key) ?? f.hint }}
            </p>
          </div>
        }
      </div>
      @if (canChange()) {
        <div>
          <button type="submit" class="btn" [disabled]="!changed() || hasProblem()" i18n>
            Save changes
          </button>
        </div>
      }
      <p class="small muted" i18n>
        Changes apply from now on. Bookings already made keep the hold that was paid, and requests
        already waiting keep their deadline.
      </p>
    </form>
  `,
  styles: `
    .bad {
      color: var(--byh-text-brand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LimitSettingsComponent {
  private readonly service = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly fields = FIELDS;
  protected readonly canChange = computed(() => this.session.can('settings'));
  protected readonly draft = signal<Record<keyof Limits, string>>(this.saved());
  protected readonly changed = computed(() => {
    const saved = this.saved();
    return FIELDS.some((f) => this.draft()[f.key].trim() !== saved[f.key]);
  });
  protected readonly hasProblem = computed(() => FIELDS.some((f) => this.problem(f.key)));

  protected problem(key: keyof Limits): string | null {
    return this.service.limitProblem(key, this.toNumber(key));
  }

  protected set(key: keyof Limits, value: string): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected save(): void {
    if (!this.changed() || this.hasProblem()) return;
    this.service.setLimits({
      tableHold: this.toNumber('tableHold'),
      acceptHours: this.toNumber('acceptHours'),
      payHours: this.toNumber('payHours'),
      alertDays: this.toNumber('alertDays'),
    });
    this.toast.show($localize`Saved. The new values apply from now on.`);
  }

  private toNumber(key: keyof Limits): number {
    const text = this.draft()[key].trim();
    return text ? Number(text) : NaN;
  }

  private saved(): Record<keyof Limits, string> {
    const { tableHold, acceptHours, payHours, alertDays } = this.service.all();
    return {
      tableHold: String(tableHold),
      acceptHours: String(acceptHours),
      payHours: String(payHours),
      alertDays: String(alertDays),
    };
  }
}
