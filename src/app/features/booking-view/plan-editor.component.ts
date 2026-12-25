import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ALL_IN_SERVICE } from '@byh/layout';
import { LayoutEditor } from '@byh/layout/editor';

import { planCategory } from '../../core/data/layout-category';
import type { Layout, Property } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';

/** Draws a property's draft table plan or space plan. Every change is saved to the draft at once. */
@Component({
  selector: 'app-plan-editor',
  imports: [DatePipe, LayoutEditor],
  template: `
    <byh-layout-editor
      [category]="category()"
      [layout]="view()?.draft ?? null"
      [outOfService]="view()?.outOfService ?? allIn"
      [extraProblems]="problems()"
      (layoutChange)="save($event)"
      (outOfServiceChange)="service.setOutOfService(property().id, $event)"
    >
      @if (view(); as v) {
        <span editorStatus class="small muted" i18n
          >Draft saved {{ v.draftSavedAt | date: 'd MMM, h:mm a' }}</span
        >
      }
      @if (service.outBookings(property().id).length; as n) {
        <p class="small" i18n>
          {{ n }} upcoming {{ n === 1 ? texts.bookingIs : texts.bookingsAre }} on something out of
          service. The “Out of service” tab lists them.
        </p>
      }
    </byh-layout-editor>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanEditorComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    bookingIs: $localize`booking is`,
    bookingsAre: $localize`bookings are`,
  };

  readonly property = input.required<Property>();

  protected readonly service = inject(BookingViewService);
  protected readonly allIn = ALL_IN_SERVICE;
  protected readonly category = computed(() =>
    planCategory(this.property().kind === 'hall' ? 'spacePlan' : 'tablePlan'),
  );
  protected readonly view = computed(() => this.service.forProperty(this.property().id));
  protected readonly problems = computed(() => {
    const view = this.view();
    return view ? this.service.saleProblems(view, view.draft) : [];
  });

  protected save(layout: Layout | null): void {
    if (!layout) return;
    if (this.view()) this.service.saveDraft(this.property().id, layout);
    else this.service.create(this.property().id, layout);
  }
}
