import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { Property } from '../../../core/models';
import { SpaceRatesComponent } from '../../spaces/space-rates.component';
import { ListingStep } from '../listing-step';

@Component({
  selector: 'app-space-rates-step',
  imports: [SpaceRatesComponent],
  providers: [{ provide: ListingStep, useExisting: SpaceRatesStepComponent }],
  template: `<app-space-rates [propertyId]="property().id" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpaceRatesStepComponent extends ListingStep {
  readonly property = input.required<Property>();

  /** Each rate saves itself. */
  collect(): Partial<Property> {
    return {};
  }
}
