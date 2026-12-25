import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { type Layout, type LayoutCategory, type TableCount, layoutText, newId } from '@byh/layout';

import { EDITOR_ENGLISH } from './english';
import { NumberField } from './fields';
import { Icon } from './icon';

/** Makes the first layout from a template of the category, or from the number of tables. */
@Component({
  selector: 'byh-layout-start',
  imports: [Icon, NumberField],
  template: `
    <section class="lv-panel">
      <h2>{{ text.templates }}</h2>
      <div class="lv-choices">
        @for (t of category().templates; track t.id) {
          <button type="button" class="lv-choice" (click)="started.emit(t.build(id()))">
            <byh-icon name="grid" />
            <span>
              <strong>{{ t.name }}</strong>
              <span class="lv-small lv-muted">{{ t.hint }}</span>
            </span>
          </button>
        }
      </div>
      @if (category().fromCounts; as build) {
        <h2>{{ text.counts }}</h2>
        <div class="lv-choices">
          @for (c of counts(); track c.seats) {
            <byh-number-field
              [label]="text.tablesFor(c.seats)"
              [min]="0"
              [max]="40"
              [value]="c.count"
              (changed)="setCount(c.seats, $event)"
            />
          }
        </div>
        <div>
          <button
            type="button"
            class="lv-btn lv-btn--strong"
            [disabled]="!total()"
            (click)="started.emit(build(id(), counts()))"
          >
            {{ text.create(total()) }}
          </button>
        </div>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutStart {
  protected readonly text = layoutText('editor', EDITOR_ENGLISH);
  readonly category = input.required<LayoutCategory>();
  readonly started = output<Layout>();

  protected readonly id = () => newId('t');
  protected readonly counts = signal<TableCount[]>([
    { seats: 2, count: 4 },
    { seats: 4, count: 4 },
    { seats: 6, count: 0 },
  ]);
  protected readonly total = computed(() => this.counts().reduce((sum, c) => sum + c.count, 0));

  protected setCount(seats: number, count: number): void {
    this.counts.update((list) => list.map((c) => (c.seats === seats ? { ...c, count } : c)));
  }
}
