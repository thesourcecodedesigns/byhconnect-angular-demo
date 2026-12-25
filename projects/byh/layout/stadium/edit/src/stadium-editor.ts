import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  type StandRing,
  copyStand,
  isStadium,
  layoutText,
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
  type ItemKinds,
  LAYOUT_EDITING,
  type OpenItem,
  TextField,
} from '@byh/layout/editor';
import {
  AddRows,
  RowActions,
  RowEditing,
  RowForm,
  RowList,
  RowShapeField,
  SeatsEditor,
  Tiers,
} from '@byh/layout/seats/edit';

import { STADIUM_EDITOR_ENGLISH } from './english';

const RINGS: readonly StandRing[] = ['lower', 'upper'];

/** Changes the stands around a ground, and the rows of each one. */
@Component({
  selector: 'byh-stands-editor',
  imports: [
    AddRows,
    ChoiceField,
    EditorFrame,
    FloorLength,
    Icon,
    RowActions,
    RowForm,
    RowList,
    RowShapeField,
    TextField,
    Tiers,
    Toolbar,
    ToolbarWidget,
  ],
  template: `
    @let f = editing.floor();
    <byh-editor-frame
      [open]="open()"
      (unitMoved)="rows.move($event)"
      (unitRemoved)="rows.removeSeat()"
      (unitsCopied)="rows.copy($event)"
    >
      <ng-template #bar>
        <div class="lv-row">
          <strong>{{ f.label }}</strong>
          <span class="lv-small lv-muted">{{
            text.summary(f.units.length, f.stand?.gate ?? '')
          }}</span>
          @if (editing.layout().floors.length < editing.category().limits.stands) {
            <button type="button" class="lv-btn" (click)="add(true)">
              <byh-icon name="copy" />{{ text.copyStand }}
            </button>
            <button type="button" class="lv-btn lv-btn--text" (click)="add(false)">
              <byh-icon name="plus" />{{ text.emptyStand }}
            </button>
          }
        </div>
      </ng-template>
      <ng-template #list><byh-row-list /></ng-template>
      <ng-template #item>
        <byh-row-form />
      </ng-template>
      <ng-template #itemActions><byh-row-actions /></ng-template>
      <ng-template #stand>
        <byh-text-field
          [label]="text.name"
          [needed]="true"
          [value]="f.label"
          (changed)="edit({ label: $event })"
        />
        @if (f.stand; as s) {
          <div class="lv-pair">
            <byh-text-field
              [label]="text.gate"
              [max]="6"
              [value]="s.gate"
              (changed)="edit({ gate: $event })"
            />
            <byh-choice-field
              [label]="text.ring"
              [choices]="rings"
              [value]="s.ring"
              (changed)="edit({ ring: $any($event) })"
            />
          </div>
        }
        @if (f.units.length) {
          <byh-choice-field
            [label]="text.category"
            [placeholder]="text.different"
            [choices]="f.sections"
            [value]="tier()"
            (changed)="edit({ tierId: $event })"
          />
        }
      </ng-template>
      <ng-template #standActions>
        <div ngToolbar class="lv-row" [attr.aria-label]="text.change(f.label)">
          <span class="lv-small">{{ text.move }}</span>
          <button
            type="button"
            ngToolbarWidget
            class="lv-btn lv-btn--icon"
            [attr.aria-label]="text.anticlockwise"
            (click)="move(-1)"
          >
            <byh-icon name="undo" />
          </button>
          <button
            type="button"
            ngToolbarWidget
            class="lv-btn lv-btn--icon"
            [attr.aria-label]="text.clockwise"
            (click)="move(1)"
          >
            <byh-icon name="redo" />
          </button>
          @if (editing.layout().floors.length > 1) {
            <button type="button" ngToolbarWidget class="lv-btn lv-btn--danger" (click)="remove()">
              <byh-icon name="remove" />{{ text.removeStand }}
            </button>
          }
        </div>
      </ng-template>
      <ng-template #place>
        <h2>{{ f.label }}</h2>
        <p class="lv-muted lv-small">
          {{ text.hint }}
        </p>
        <byh-row-shape />
        <div class="lv-row">
          <byh-floor-length />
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
  protected readonly text = layoutText('stadiumEditor', STADIUM_EDITOR_ENGLISH);
  protected readonly rings = RINGS.map((id) => ({ id, label: this.text.rings[id] }));

  /** The category of every row in this stand, or empty when they differ. */
  protected readonly tier = computed(() => {
    const used = new Set(this.editing.floor().units.map((u) => u.sectionId));
    return used.size === 1 ? [...used][0] : '';
  });

  /** The stand or the row in the popover. */
  protected readonly open = computed<OpenItem | null>(() => {
    if (this.editing.openKind() !== 'stand') return this.rows.open();
    const floor = this.editing.floor();
    return {
      title: floor.label,
      item: floor,
      menu: [
        ...(this.editing.layout().floors.length < this.editing.category().limits.stands
          ? [{ label: this.text.copyStand, icon: 'copy' as const, run: () => this.add(true) }]
          : []),
        ...(this.editing.layout().floors.length > 1
          ? [
              {
                label: this.text.removeNamed(floor.label),
                icon: 'remove' as const,
                danger: true,
                run: () => this.remove(),
              },
            ]
          : []),
      ],
      edit: (patch: ItemKinds['stand']['patch']) => this.edit(patch),
    };
  });

  protected add(copy: boolean): void {
    const id = newId('st');
    const { id: fromId } = this.editing.floor();
    const taken = new Set(this.editing.layout().floors.map((f) => f.label.toLowerCase()));
    let n = 0;
    while (taken.has(this.text.newStand(rowName(n)).toLowerCase())) n++;
    const label = this.text.newStand(rowName(n));
    this.editing.commit((d) => {
      const at = d.floors.findIndex((f) => f.id === fromId);
      const from = d.floors[at];
      d.floors.splice(
        at + 1,
        0,
        copy ? copyStand(id, label, from) : newStand(id, label, from, this.text.pitch),
      );
    });
    this.editing.openStand(id);
  }

  protected edit({ label, gate, ring, tierId }: ItemKinds['stand']['patch']): void {
    this.editing.edit((f) => {
      if (label) f.label = label;
      f.stand = { ring: ring ?? f.stand!.ring, gate: gate ?? f.stand!.gate };
      if (tierId) for (const u of f.units) u.sectionId = tierId;
    });
  }

  protected move(step: 1 | -1): void {
    const { id } = this.editing.floor();
    this.editing.commit((d) => moveStand(d, id, step));
  }

  protected remove(): void {
    this.editing.removeFloor(
      this.text.askRemoveStand(this.editing.floor().label),
      this.text.removeStand,
    );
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
