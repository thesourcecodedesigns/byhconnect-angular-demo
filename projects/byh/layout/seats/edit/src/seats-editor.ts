import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { newId, newLevel } from '@byh/layout';
import { EditorFrame, FloorLength, FloorTabs, LAYOUT_EDITING, TextField } from '@byh/layout/editor';

import { AddRows, RowActions, RowEditing, RowForm, RowList, RowShapeField } from './rows';
import { Tiers } from './tiers';

/** Changes the levels, rows and price tiers of a seat map. */
@Component({
  selector: 'byh-seats-editor',
  imports: [
    AddRows,
    EditorFrame,
    FloorLength,
    FloorTabs,
    RowActions,
    RowForm,
    RowList,
    RowShapeField,
    TextField,
    Tiers,
  ],
  template: `
    @let f = editing.floor();
    <byh-editor-frame
      [open]="rows.open()"
      (unitMoved)="rows.move($event)"
      (unitRemoved)="rows.removeSeat()"
      (unitsCopied)="rows.copy($event)"
    >
      <ng-template #bar>
        <byh-floor-tabs label="Levels" one="Level" (added)="addLevel()" />
      </ng-template>
      <ng-template #list><byh-row-list /></ng-template>
      <ng-template #item>
        <byh-row-form />
      </ng-template>
      <ng-template #itemActions><byh-row-actions /></ng-template>
      <ng-template #place>
        <h2>{{ f.label }}</h2>
        <p class="lv-muted lv-small">
          Select a seat to change its row. Drag a row, or use the arrow keys once a seat is
          selected, to move it. Hold Shift, or draw a box, to select several seats.
        </p>
        <byh-text-field
          label="Level name"
          [needed]="true"
          [value]="f.label"
          (changed)="rename($event)"
        />
        <byh-row-shape />
        <div class="lv-row">
          <byh-floor-length />
          @if (editing.layout().floors.length > 1) {
            <button type="button" class="lv-btn lv-btn--danger" (click)="remove()">
              Remove level
            </button>
          }
        </div>
      </ng-template>
      <ng-template #panels>
        <byh-add-rows />
        <byh-tiers />
      </ng-template>
    </byh-editor-frame>
  `,
  providers: [RowEditing],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatsEditor {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly rows = inject(RowEditing);

  protected addLevel(): void {
    const id = newId('lv');
    const { floors } = this.editing.layout();
    const taken = new Set(floors.map((f) => f.label));
    const label =
      ['Balcony', 'Upper balcony'].find((l) => !taken.has(l)) ?? `Level ${floors.length + 1}`;
    this.editing.commit((d) => void d.floors.push(newLevel(id, label, d.floors[0])));
    this.editing.openFloor(id);
  }

  protected rename(label: string): void {
    this.editing.edit((f) => void (f.label = label));
  }

  protected remove(): void {
    this.editing.removeFloor(`Remove ${this.editing.floor().label}?`, 'Remove level');
  }
}
