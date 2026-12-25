import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import type { Property } from '../../../core/models';
import { SettingsService } from '../../../core/services/settings.service';
import { ListingStep } from '../listing-step';

@Component({
  selector: 'app-amenities-step',
  providers: [{ provide: ListingStep, useExisting: AmenitiesStepComponent }],
  template: `
    @for (g of groups(); track g.group) {
      <div class="panel" role="group" [attr.aria-label]="g.group">
        <h3>{{ g.group }}</h3>
        <div class="row">
          @for (a of g.items; track a) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="chosen().includes(a)"
              (click)="toggle(a)"
            >
              {{ a }}
            </button>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AmenitiesStepComponent extends ListingStep implements OnInit {
  readonly property = input.required<Property>();
  private readonly settings = inject(SettingsService);
  protected readonly groups = computed(() => {
    const groups = this.settings
      .all()
      .amenities[this.property().kind].filter((g) => g.items.length);
    const offered = groups.flatMap((g) => g.items);
    const old = this.property().amenities.filter((a) => !offered.includes(a));
    return old.length ? [...groups, { group: 'No longer offered', items: old }] : groups;
  });
  protected readonly chosen = signal<string[]>([]);

  ngOnInit(): void {
    this.chosen.set(this.property().amenities);
  }

  protected toggle(a: string): void {
    this.chosen.update((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]));
  }

  collect(): Partial<Property> {
    return { amenities: this.chosen() };
  }
}
