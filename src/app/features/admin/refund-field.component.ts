import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { InrPipe } from '../../ui/inr.pipe';

/** Chooses how much of an app payment goes back to the guest. */
@Component({
  selector: 'app-refund-field',
  imports: [InrPipe, MatFormFieldModule, MatInputModule],
  template: `
    <div class="row" role="group" aria-label="Refund" i18n-aria-label>
      @for (c of choices(); track c.label) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="amount() === c.value"
          (click)="amount.set(c.value)"
        >
          {{ c.label }}
        </button>
      }
    </div>
    <mat-form-field>
      <mat-label i18n>Refund to the guest</mat-label>
      <span matTextPrefix>₹&nbsp;</span>
      <input
        matInput
        inputmode="numeric"
        [value]="shown()"
        (input)="type($any($event.target).value)"
      />
      <mat-hint i18n>Up to {{ most() | inr }}, paid in the app</mat-hint>
    </mat-form-field>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.875rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundFieldComponent {
  readonly most = input.required<number>();
  /** What the guest asked for, offered as a shortcut. */
  readonly asked = input(0);
  /** Whether "No refund" is one of the choices. */
  readonly none = input(false);
  /** NaN while the text is not a number. */
  readonly amount = model.required<number>();

  protected readonly shown = computed(() =>
    Number.isNaN(this.amount()) ? '' : String(this.amount()),
  );
  protected readonly choices = computed(() => {
    const most = this.most();
    const list = [
      { label: $localize`Full refund`, value: most },
      { label: $localize`Half`, value: Math.round(most / 2) },
      ...(this.none() ? [{ label: $localize`No refund`, value: 0 }] : []),
    ];
    const asked = this.asked();
    return asked > 0 && asked < most && !list.some((c) => c.value === asked)
      ? [{ label: $localize`What they asked`, value: asked }, ...list]
      : list;
  });

  protected type(text: string): void {
    const digits = text.replace(/[,\s₹]/g, '');
    this.amount.set(digits ? Number(digits) : NaN);
  }
}
