import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { Schedule } from '../../../core/models';

/** The first and last day. The last day can stay empty. */
@Component({
  selector: 'app-schedule-fields',
  imports: [MatFormFieldModule, MatInputModule],
  template: `
    <mat-form-field>
      <mat-label i18n>First day</mat-label>
      <input
        matInput
        type="date"
        [value]="value().from"
        (change)="changed.emit({ from: $any($event.target).value })"
      />
    </mat-form-field>
    <mat-form-field>
      <mat-label i18n>Last day (optional)</mat-label>
      <input
        matInput
        type="date"
        [min]="value().from"
        [value]="value().to"
        (change)="changed.emit({ to: $any($event.target).value })"
      />
    </mat-form-field>
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduleFieldsComponent {
  readonly value = input.required<Schedule>();
  readonly changed = output<Partial<Schedule>>();
}
