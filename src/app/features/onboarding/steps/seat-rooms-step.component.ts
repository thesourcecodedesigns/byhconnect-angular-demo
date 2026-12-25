import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { allUnits } from '../../../core/data/layout-checks';
import type { Property } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { LayoutViewComponent } from '../../../layout-view/layout-view.component';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';

/** The screens of a cinema or the rooms of a seminar hall. Each has its own seat drawing. */
@Component({
  selector: 'app-seat-rooms-step',
  imports: [IconComponent, LayoutViewComponent, RouterLink],
  providers: [{ provide: ListingStep, useExisting: SeatRoomsStepComponent }],
  template: `
    <p class="muted">
      Draw the seats of each {{ word().one }}. Guests choose their seats from this drawing.
    </p>
    <div class="rooms">
      @for (m of rooms(); track m.id) {
        <section class="panel">
          <div class="panel-head">
            <h3>{{ m.name }}</h3>
            <a class="btn btn--outline btn--sm" [routerLink]="['/events/seat-maps', m.id]"
              >Edit seats</a
            >
          </div>
          <p class="small muted">{{ m.seats }} seats</p>
          @if (m.problem) {
            <p class="notice notice--wait">
              <app-icon name="triangle-alert" /><span>{{ m.problem }}</span>
            </p>
          }
          <app-layout-view [floor]="m.draft.floors[0]" />
        </section>
      } @empty {
        <p class="empty">No {{ word().many }} yet.</p>
      }
    </div>
    <div>
      <a class="btn btn--outline" routerLink="/events/seat-maps/new"
        ><app-icon name="plus" />Add a {{ word().one }}</a
      >
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .rooms {
      display: grid;
      gap: 1rem;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      align-items: start;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatRoomsStepComponent extends ListingStep {
  readonly property = input.required<Property>();
  private readonly service = inject(EventsService);

  protected readonly word = this.service.roomWord;
  protected readonly rooms = computed(() =>
    this.service.maps().map((m) => ({
      ...m,
      seats: allUnits(m.draft).length,
      problem: this.service.mapProblems(m)[0]?.message ?? null,
    })),
  );

  /** The seat editor saves every change itself. */
  collect(): Partial<Property> {
    return {};
  }
}
