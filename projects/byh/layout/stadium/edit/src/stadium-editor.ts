import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  type LayoutFloor,
  type StandRing,
  copyStand,
  isStadium,
  moveStand,
  newId,
  newStand,
  rowName,
} from '@byh/layout';
import {
  ChoiceField,
  EditorFrame,
  FloorLength,
  Icon,
  LAYOUT_EDITING,
  TextField,
} from '@byh/layout/editor';
import { AddRows, RowEditing, RowForm, RowList, SeatsEditor, Tiers } from '@byh/layout/seats/edit';

const RINGS: { id: StandRing; label: string }[] = [
  { id: 'lower', label: 'Lower' },
  { id: 'upper', label: 'Upper' },
];

/** Changes the stands around a ground, and the rows of each one. */
@Component({
  selector: 'byh-stands-editor',
  imports: [
    AddRows,
    ChoiceField,
    EditorFrame,
    FloorLength,
    Icon,
    RowForm,
    RowList,
    TextField,
    Tiers,
  ],
  template: `
    @let f = editing.floor();
    <byh-editor-frame (unitMoved)="rows.move($event)" (unitRemoved)="rows.removeSeat()">
      <ng-template #bar>
        <div class="lv-row">
          <strong>{{ f.label }}</strong>
          <span class="lv-small lv-muted"
            >{{ f.units.length }} seats{{ f.stand?.gate ? ', Gate ' + f.stand?.gate : '' }}</span
          >
          @if (editing.layout().floors.length < editing.category().limits.stands) {
            <button type="button" class="lv-btn" (click)="add(true)">
              <byh-icon name="copy" />Copy stand
            </button>
            <button type="button" class="lv-btn lv-btn--text" (click)="add(false)">
              <byh-icon name="plus" />Empty stand
            </button>
          }
        </div>
      </ng-template>
      <ng-template #list><byh-row-list /></ng-template>
      <ng-template #item>
        <h2>Row {{ rows.row()?.row }}</h2>
        <byh-row-form />
      </ng-template>
      <ng-template #place>
        <h2>{{ f.label }}</h2>
        <p class="lv-muted lv-small">
          Select a seat to change its row. Drag a row, or use the arrow keys, to move it.
        </p>
        <byh-text-field
          label="Stand name"
          [needed]="true"
          [value]="f.label"
          (changed)="edit({ label: $event })"
        />
        @if (f.stand; as s) {
          <div class="lv-pair">
            <byh-text-field
              label="Gate"
              [max]="6"
              [value]="s.gate"
              (changed)="edit({ stand: { ring: s.ring, gate: $event } })"
            />
            <byh-choice-field
              label="Tier"
              [choices]="rings"
              [value]="s.ring"
              (changed)="edit({ stand: { ring: $any($event), gate: s.gate } })"
            />
          </div>
        }
        @if (f.units.length) {
          <byh-choice-field
            label="Ticket category of all rows"
            placeholder="Different rows"
            [choices]="f.sections"
            [value]="tier()"
            (changed)="setTier($event)"
          />
        }
        <div class="lv-row">
          <span class="lv-small">Move around the ground</span>
          <button
            type="button"
            class="lv-btn lv-btn--icon"
            aria-label="Move anticlockwise"
            (click)="move(-1)"
          >
            <byh-icon name="undo" />
          </button>
          <button
            type="button"
            class="lv-btn lv-btn--icon"
            aria-label="Move clockwise"
            (click)="move(1)"
          >
            <byh-icon name="redo" />
          </button>
        </div>
        <div class="lv-row">
          <byh-floor-length />
          @if (editing.layout().floors.length > 1) {
            <button type="button" class="lv-btn lv-btn--danger" (click)="remove()">
              Remove stand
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
export class StandsEditor {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly rows = inject(RowEditing);
  protected readonly rings = RINGS;

  /** The category of every row in this stand, or empty when they differ. */
  protected readonly tier = computed(() => {
    const used = new Set(this.editing.floor().units.map((u) => u.sectionId));
    return used.size === 1 ? [...used][0] : '';
  });

  protected add(copy: boolean): void {
    const id = newId('st');
    const { id: fromId } = this.editing.floor();
    const taken = new Set(this.editing.layout().floors.map((f) => f.label.toLowerCase()));
    let n = 0;
    while (taken.has(`stand ${rowName(n)}`.toLowerCase())) n++;
    const label = `Stand ${rowName(n)}`;
    this.editing.commit((d) => {
      const at = d.floors.findIndex((f) => f.id === fromId);
      const from = d.floors[at];
      d.floors.splice(at + 1, 0, copy ? copyStand(id, label, from) : newStand(id, label, from));
    });
    this.editing.openFloor(id);
  }

  protected edit(patch: Partial<LayoutFloor>): void {
    this.editing.edit((f) => void Object.assign(f, patch));
  }

  protected setTier(tierId: string): void {
    this.editing.edit((f) => f.units.forEach((u) => (u.sectionId = tierId)));
  }

  protected move(step: 1 | -1): void {
    const { id } = this.editing.floor();
    this.editing.commit((d) => moveStand(d, id, step));
  }

  protected remove(): void {
    this.editing.removeFloor(`Remove ${this.editing.floor().label}?`, 'Remove stand');
  }
}

/** A ground that was drawn as plain seats has no stands to edit, so it gets the editor for seats. */
@Component({
  selector: 'byh-stadium-editor',
  imports: [SeatsEditor, StandsEditor],
  template: `
    @if (hasStands()) {
      <byh-stands-editor />
    } @else {
      <byh-seats-editor />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StadiumEditor {
  private readonly editing = inject(LAYOUT_EDITING);
  protected readonly hasStands = computed(() => isStadium(this.editing.layout()));
}
