import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SeatsDrawing } from '@byh/layout/seats';
import { LAYOUT_VIEW } from '@byh/layout/viewer';

import { StadiumMap } from './stadium-map';

/** The stands around the pitch, or the seats of the stand that is open. */
@Component({
  selector: 'byh-stadium-drawing',
  imports: [SeatsDrawing, StadiumMap],
  template: `
    @if (view.overview()) {
      <byh-stadium-map />
    } @else {
      <byh-seats-drawing />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StadiumDrawing {
  protected readonly view = inject(LAYOUT_VIEW);
}
