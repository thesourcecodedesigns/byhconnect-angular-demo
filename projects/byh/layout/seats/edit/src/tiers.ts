import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { allUnits, newId } from '@byh/layout';
import { AddName, Icon, LAYOUT_EDITING, TextField } from '@byh/layout/editor';

/** The price tiers. Every level and stand shares them. */
@Component({
  selector: 'byh-tiers',
  imports: [AddName, Icon, TextField],
  template: `
    @let tiers = editing.floor().sections;
    <section class="lv-panel">
      <h2>{{ words().title }}</h2>
      <p class="lv-muted lv-small">{{ words().hint }}</p>
      @for (t of tiers; track t.id; let i = $index) {
        <div class="lv-line">
          <span class="lv-dot" [attr.data-tier]="i"></span>
          <byh-text-field
            [label]="'Tier name, now ' + t.label"
            [bare]="true"
            [needed]="true"
            [value]="t.label"
            (changed)="rename(t.id, $event)"
          />
          @if (tiers.length > 1) {
            <button
              type="button"
              class="lv-btn lv-btn--danger lv-btn--icon"
              [attr.aria-label]="'Remove ' + t.label"
              (click)="remove(t.id)"
            >
              <byh-icon name="x" />
            </button>
          }
        </div>
      }
      @if (tiers.length < editing.category().limits.tiers) {
        <byh-add-name label="New tier name" [placeholder]="words().example" (added)="add($event)" />
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tiers {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly words = computed(() =>
    this.editing.floor().stand
      ? {
          title: 'Ticket categories',
          hint: 'Stands at the same price share a category. You set the prices for every match.',
          example: 'New, such as Family',
        }
      : {
          title: 'Price tiers',
          hint: 'You set the price of each tier for every show.',
          example: 'New tier, such as Student',
        },
  );

  protected add(label: string): void {
    const id = newId('t');
    this.editing.commit((d) => d.floors.forEach((f) => f.sections.push({ id, label })));
  }

  protected rename(id: string, label: string): void {
    this.editing.commit((d) =>
      d.floors.forEach((f) => (f.sections.find((s) => s.id === id)!.label = label)),
    );
  }

  protected remove(id: string): void {
    if (allUnits(this.editing.layout()).some((u) => u.sectionId === id))
      return this.editing.say('Move its rows to another tier first.');
    this.editing.commit((d) =>
      d.floors.forEach((f) => (f.sections = f.sections.filter((s) => s.id !== id))),
    );
  }
}
