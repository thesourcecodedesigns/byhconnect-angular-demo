import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** Chips that switch on and off, for choosing several short words. */
@Component({
  selector: 'app-chip-picker',
  template: `
    <div class="row" role="group" [attr.aria-label]="label()">
      @for (o of options(); track o) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="chosen().includes(o)"
          (click)="toggle(o)"
        >
          {{ o }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChipPickerComponent {
  readonly label = input.required<string>();
  readonly options = input.required<string[]>();
  readonly chosen = model.required<string[]>();

  protected toggle(o: string): void {
    this.chosen.update((list) => (list.includes(o) ? list.filter((x) => x !== o) : [...list, o]));
  }
}
