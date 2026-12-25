import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { Property } from '../../../core/models';
import { LayoutEditorComponent } from '../../booking-view/layout-editor.component';
import { ListingStep } from '../listing-step';

@Component({
  selector: 'app-tables-step',
  imports: [LayoutEditorComponent],
  providers: [{ provide: ListingStep, useExisting: TablesStepComponent }],
  template: `
    <p class="muted" style="margin-bottom: 1rem">
      {{
        property().status === 'live'
          ? 'Edit the draft here, then publish it from Booking view.'
          : 'Our team checks this first plan with your property. Later changes go live when you publish them.'
      }}
    </p>
    <app-layout-editor [propertyId]="property().id" [viewType]="viewType()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablesStepComponent extends ListingStep {
  readonly property = input.required<Property>();

  protected readonly viewType = computed(() =>
    this.property().kind === 'hall' ? 'spacePlan' : 'tablePlan',
  );

  /** The editor saves every change itself. */
  collect(): Partial<Property> {
    return {};
  }
}
