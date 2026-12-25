import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { allUnits, layoutText, newId } from '@byh/layout';
import { AddName, Icon, LAYOUT_EDITING, TextField } from '@byh/layout/editor';

import { SEATS_EDITOR_ENGLISH } from './english';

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
            [label]="text.tierName(t.label)"
            [bare]="true"
            [needed]="true"
            [value]="t.label"
            (changed)="rename(t.id, $event)"
          />
          @if (tiers.length > 1) {
            <button
              type="button"
              class="lv-btn lv-btn--danger lv-btn--icon"
              [attr.aria-label]="text.removeTier(t.label)"
              (click)="remove(t.id)"
            >
              <byh-icon name="x" />
            </button>
          }
        </div>
      }
      @if (tiers.length < editing.category().limits.tiers) {
        <byh-add-name
          [label]="text.newTier"
          [placeholder]="words().example"
          (added)="add($event)"
        />
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tiers {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly words = computed(() =>
    this.editing.floor().stand
      ? {
          title: this.text.categories,
          hint: this.text.categoriesHint,
          example: this.text.categoryExample,
        }
      : {
          title: this.text.tiers,
          hint: this.text.tiersHint,
          example: this.text.tierExample,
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
      return this.editing.say(this.text.tierInUse);
    this.editing.commit((d) =>
      d.floors.forEach((f) => (f.sections = f.sections.filter((s) => s.id !== id))),
    );
  }
}
