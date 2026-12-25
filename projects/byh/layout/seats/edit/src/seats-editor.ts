import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { layoutText, newId, newLevel } from '@byh/layout';
import { EditorFrame, FloorLength, FloorTabs, LAYOUT_EDITING, TextField } from '@byh/layout/editor';

import { SEATS_EDITOR_ENGLISH } from './english';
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
        <byh-floor-tabs [label]="text.levels" [one]="text.level" (added)="addLevel()" />
      </ng-template>
      <ng-template #list><byh-row-list /></ng-template>
      <ng-template #item>
        <byh-row-form />
      </ng-template>
      <ng-template #itemActions><byh-row-actions /></ng-template>
      <ng-template #place>
        <h2>{{ f.label }}</h2>
        <p class="lv-muted lv-small">
          {{ text.hint }}
        </p>
        <byh-text-field
          [label]="text.levelName"
          [needed]="true"
          [value]="f.label"
          (changed)="rename($event)"
        />
        <byh-row-shape />
        <div class="lv-row">
          <byh-floor-length />
          @if (editing.layout().floors.length > 1) {
            <button type="button" class="lv-btn lv-btn--danger" (click)="remove()">
              {{ text.removeLevel }}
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
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly rows = inject(RowEditing);

  protected addLevel(): void {
    const id = newId('lv');
    const { floors } = this.editing.layout();
    const taken = new Set(floors.map((f) => f.label));
    let n = 2;
    while (taken.has(this.text.newLevel(n))) n++;
    const label = this.text.newLevel(n);
    this.editing.commit((d) => void d.floors.push(newLevel(id, label, d.floors[0])));
    this.editing.openFloor(id);
  }

  protected rename(label: string): void {
    this.editing.edit((f) => void (f.label = label));
  }

  protected remove(): void {
    this.editing.removeFloor(
      this.text.askRemoveLevel(this.editing.floor().label),
      this.text.removeLevel,
    );
  }
}
