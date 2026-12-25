import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { allUnits, standsOf } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import type { Property } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';

/** The screens of a cinema or the rooms of a seminar hall, or the ground of a stadium. Each has its own seat drawing. */
@Component({
  selector: 'app-seat-rooms-step',
  imports: [IconComponent, LayoutViewer, RouterLink],
  providers: [{ provide: ListingStep, useExisting: SeatRoomsStepComponent }],
  template: `
    <p class="muted" i18n>
      Draw the seats of each {{ word().one }}. Guests choose their seats from this drawing.
    </p>
    <div class="rooms">
      @for (m of rooms(); track m.id) {
        <section class="panel">
          <div class="panel-head">
            <h3>{{ m.name }}</h3>
            <a class="btn btn--outline btn--sm" [routerLink]="['/events/seat-maps', m.id]" i18n
              >Edit seats</a
            >
          </div>
          <p class="small muted" i18n>
            {{ m.seats }} seats{{ m.stands.length ? texts.inStands(m.stands.length) : '' }}
          </p>
          @if (m.problem) {
            <p class="notice notice--wait">
              <app-icon name="triangle-alert" /><span>{{ m.problem }}</span>
            </p>
          }
          <byh-layout-viewer
            [category]="service.category()"
            [layout]="m.draft"
            (floorIdChange)="open(m.id)"
          />
        </section>
      } @empty {
        <p class="empty" i18n>No {{ word().many }} yet.</p>
      }
    </div>
    <div>
      <a class="btn btn--outline" routerLink="/events/seat-maps/new" i18n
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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    inStands: (count: unknown) => $localize` in ${count}:count: stands`,
  };

  readonly property = input.required<Property>();
  protected readonly service = inject(EventsService);

  private readonly router = inject(Router);

  protected readonly word = this.service.roomWord;
  protected readonly rooms = computed(() =>
    this.service.maps().map((m) => ({
      ...m,
      seats: allUnits(m.draft).length,
      stands: standsOf(m.draft),
      problem: this.service.mapProblems(m)[0]?.message ?? null,
    })),
  );

  protected open(id: string): void {
    void this.router.navigate(['/events/seat-maps', id]);
  }

  /** The seat editor saves every change itself. */
  collect(): Partial<Property> {
    return {};
  }
}
