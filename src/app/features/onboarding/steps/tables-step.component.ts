import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Property } from '../../../core/models';
import { PlanEditorComponent } from '../../booking-view/plan-editor.component';
import { ListingStep } from '../listing-step';

@Component({
  selector: 'app-tables-step',
  imports: [PlanEditorComponent],
  providers: [{ provide: ListingStep, useExisting: TablesStepComponent }],
  template: `
    <p class="muted" style="margin-bottom: 1rem">
      {{ property().status === 'live' ? texts.editTheDraftHere : texts.ourTeamChecksThis }}
    </p>
    <app-plan-editor [property]="property()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablesStepComponent extends ListingStep {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    editTheDraftHere: $localize`Edit the draft here, then publish it from Booking view.`,
    ourTeamChecksThis: $localize`Our team checks this first plan with your property. Later changes go live when you publish them.`,
  };

  readonly property = input.required<Property>();

  /** The editor saves every change itself. */
  collect(): Partial<Property> {
    return {};
  }
}
