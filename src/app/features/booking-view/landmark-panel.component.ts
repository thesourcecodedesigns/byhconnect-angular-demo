import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { Landmark, LayoutFloor } from '../../core/models';
import { IconComponent } from '../../ui/icon.component';

/** Changes the landmark that is selected on a plan. */
@Component({
  selector: 'app-landmark-panel',
  imports: [IconComponent, MatFormFieldModule, MatInputModule],
  template: `
    @let l = landmark();
    <h2>{{ l.label }}</h2>
    <mat-form-field>
      <mat-label>Label</mat-label>
      <input
        matInput
        maxlength="24"
        [value]="l.label"
        (change)="edited.emit({ label: $any($event.target).value.trim() })"
      />
    </mat-form-field>
    <div class="pair">
      <mat-form-field>
        <mat-label>Width</mat-label>
        <input
          matInput
          type="number"
          min="1"
          [max]="floor().width"
          [value]="l.w"
          (change)="edited.emit({ w: +$any($event.target).value })"
        />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Depth</mat-label>
        <input
          matInput
          type="number"
          min="1"
          [max]="floor().height"
          [value]="l.h"
          (change)="edited.emit({ h: +$any($event.target).value })"
        />
      </mat-form-field>
    </div>
    <div class="row">
      <button type="button" class="btn btn--outline btn--sm" (click)="turned.emit()">
        <app-icon name="rotate-cw" [size]="16" />Turn
      </button>
      <button type="button" class="btn btn--danger btn--sm" (click)="removed.emit()">
        <app-icon name="trash-2" [size]="16" />Remove
      </button>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .pair {
      display: grid;
      gap: 0.75rem;
      grid-template-columns: 1fr 1fr;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandmarkPanelComponent {
  readonly landmark = input.required<Landmark>();
  readonly floor = input.required<LayoutFloor>();
  readonly edited = output<Partial<Landmark>>();
  readonly turned = output<void>();
  readonly removed = output<void>();
}
