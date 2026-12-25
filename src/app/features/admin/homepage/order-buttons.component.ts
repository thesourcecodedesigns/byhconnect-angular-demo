import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { IconComponent } from '../../../ui/icon.component';

/** Moves one item up or down in the order guests see. */
@Component({
  selector: 'app-order-buttons',
  imports: [IconComponent],
  template: `
    <button
      type="button"
      class="btn btn--text btn--sm btn--icon"
      [attr.aria-label]="texts.moveUp(name())"
      [disabled]="first()"
      (click)="moved.emit(-1)"
    >
      <app-icon name="chevron-up" [size]="18" />
    </button>
    <button
      type="button"
      class="btn btn--text btn--sm btn--icon"
      [attr.aria-label]="texts.moveDown(name())"
      [disabled]="last()"
      (click)="moved.emit(1)"
    >
      <app-icon name="chevron-down" [size]="18" />
    </button>
  `,
  styles: `
    :host {
      display: flex;
    }
    .btn {
      width: 2.25rem;
    }
    .btn:disabled {
      background: transparent;
      opacity: 0.4;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderButtonsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    moveUp: (name: unknown) => $localize`Move ${name}:name: up`,
    moveDown: (name: unknown) => $localize`Move ${name}:name: down`,
  };

  readonly name = input.required<string>();
  readonly first = input(false);
  readonly last = input(false);
  readonly moved = output<1 | -1>();
}
