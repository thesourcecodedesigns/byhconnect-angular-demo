import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import {
  ChangeDetectionStrategy,
  Component,
  Injectable,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';
import {
  type Aisles,
  type LayoutUnit,
  type RowShape,
  addRows,
  allUnits,
  copyRows,
  layoutText,
  newId,
  redrawRow,
  removedSeats,
  rowsOf,
} from '@byh/layout';
import {
  ChoiceField,
  Icon,
  type ItemKinds,
  LAYOUT_EDITING,
  LandmarkMenu,
  NumberField,
  type OpenItem,
  TextField,
} from '@byh/layout/editor';
import type { ItemMove } from '@byh/layout/viewer';

import { SEATS_EDITOR_ENGLISH } from './english';

const MAX_ROWS = 20;

/** Changes the rows of the open level or stand. An editor of seats provides it. */
@Injectable()
export class RowEditing {
  private readonly editing = inject(LAYOUT_EDITING);
  private readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);

  readonly rows = computed(() => rowsOf(this.editing.floor()));
  /** The row of the seat that is selected. */
  readonly row = computed(
    () => this.rows().find((r) => r.row === this.editing.unit()?.row) ?? null,
  );
  /** The row in the popover. */
  readonly open = computed<OpenItem<'seat'> | null>(() => {
    const row = this.row();
    const seat = this.editing.unit();
    return row && seat
      ? {
          title: this.text.row(row.row),
          name: this.text.rowInText(row.row),
          item: { ...row, seat },
          menu: [
            {
              label: this.text.removeSeat(seat.label),
              icon: 'remove',
              danger: true,
              run: () => this.removeSeat(),
            },
            {
              label: this.text.removeRow(row.row),
              icon: 'remove',
              danger: true,
              run: () => this.remove(row.row),
            },
          ],
          edit: (patch) => this.edit(patch),
        }
      : null;
  });
  /** Stadiums call a price tier a category. */
  readonly tierWord = computed(() =>
    this.editing.floor().stand ? this.text.category : this.text.tier,
  );
  readonly aisles = this.text.aisleChoices.map((label, i) => ({ id: `${i}`, label }));

  tier(id: string): { label: string; index: number } {
    const { sections } = this.editing.floor();
    const index = sections.findIndex((s) => s.id === id);
    return { index, label: sections[index]?.label ?? this.text.noTier };
  }

  add(rows: { count: number; seats: number; aisles: Aisles; tierId: string }): void {
    const prefix = newId('s');
    this.editing.edit((floor, layout) => addRows(floor, layout, prefix, rows));
    const first = this.editing.floor().units.find((u) => u.unitId.startsWith(prefix));
    if (first) this.editing.open(first.unitId);
  }

  /** Changes the row of the seat that is selected, as one step to undo. */
  edit({ row: name, tierId, size, aisles }: ItemKinds['seat']['patch']): void {
    const { row } = this.row()!;
    const next = name?.toUpperCase() ?? row;
    if (next !== row) {
      // Every stand of a stadium has its own row names.
      const floor = this.editing.floor();
      const rivals = floor.stand ? floor.units : allUnits(this.editing.layout());
      if (rivals.some((u) => u.row === next)) return this.editing.refuse(this.text.rowExists(next));
      if (!/^[A-Z]{1,3}$/.test(next)) return this.editing.refuse(this.text.rowLetters);
    }
    const redraw = size !== undefined || aisles !== undefined;
    if (next === row && !tierId && !redraw) return;
    this.editing.edit((f) => {
      if (tierId) for (const u of f.units) if (u.row === row) u.sectionId = tierId;
      if (redraw)
        redrawRow(
          f,
          newId('s'),
          rowsOf(f).find((r) => r.row === row)!,
          { size, aisles },
          this.editing.category().limits.seatsPerRow,
        );
      if (next !== row)
        for (const u of f.units)
          if (u.row === row)
            Object.assign(u, { row: next, label: next + u.label.slice(row.length) });
    });
    if (!this.editing.unit())
      this.editing.select(this.editing.floor().units.find((u) => u.row === next)!.unitId);
  }

  removeSeat(): void {
    const id = this.editing.selectedId();
    const next = this.row()!.seats.find((s) => s.unitId !== id)?.unitId ?? null;
    this.editing.edit((f) => void (f.units = f.units.filter((u) => u.unitId !== id)));
    this.editing.select(next);
  }

  /** Copies the rows of these seats. */
  copy(seats: readonly LayoutUnit[]): void {
    const names = seats.flatMap((s) => s.row ?? []);
    let ids: string[] = [];
    this.editing.edit((f, layout) => void (ids = copyRows(f, layout, newId('s'), names)));
    this.editing.selectAll(ids);
  }

  /** How many seats were removed from the row of the seat that is selected. */
  readonly removed = computed(() => {
    const row = this.row();
    return row ? removedSeats(row).length : 0;
  });

  putBackSeats(): void {
    const { row } = this.row()!;
    this.editing.edit((f) =>
      redrawRow(
        f,
        newId('s'),
        rowsOf(f).find((r) => r.row === row)!,
        { restore: true },
      ),
    );
  }

  remove(row: string): void {
    this.editing.edit((f) => void (f.units = f.units.filter((u) => u.row !== row)));
    this.editing.select(null);
  }

  /** The drawing moves a row as a whole and calls it `row:` and its letter. */
  move(m: ItemMove): void {
    const row = m.id.replace(/^row:/, '');
    this.editing.edit((f) => {
      for (const u of f.units)
        if (u.row === row) {
          u.x += m.dx;
          u.y += m.dy;
        }
    });
  }
}

/** The fields for the row of the seat that is selected. */
@Component({
  selector: 'byh-row-form',
  imports: [ChoiceField, NumberField, TextField],
  template: `
    @if (rows.row(); as r) {
      <div class="lv-pair">
        <byh-text-field
          [label]="text.rowName"
          [max]="3"
          [describedBy]="editing.refusal() ? editing.refusalId : null"
          [value]="r.row"
          (changed)="rows.edit({ row: $event })"
        />
        <byh-number-field
          [label]="text.seats"
          [max]="editing.category().limits.seatsPerRow"
          [value]="r.size"
          (changed)="rows.edit({ size: $event })"
        />
        <byh-choice-field
          [label]="rows.tierWord()"
          [choices]="editing.floor().sections"
          [value]="r.tierId"
          (changed)="rows.edit({ tierId: $event })"
        />
        <byh-choice-field
          [label]="text.aisles"
          [choices]="rows.aisles"
          [value]="'' + r.aisles"
          (changed)="rows.edit({ aisles: $any(+$event) })"
        />
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowForm {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly rows = inject(RowEditing);
}

/** What can be done with the seat that is selected, or with its row. */
@Component({
  selector: 'byh-row-actions',
  imports: [Icon, Toolbar, ToolbarWidget],
  template: `
    @if (rows.row(); as r) {
      <div ngToolbar class="lv-row" [attr.aria-label]="text.changeRow(r.row)">
        @if (!editing.phone()) {
          <button type="button" ngToolbarWidget class="lv-btn" (click)="rows.removeSeat()">
            {{ text.removeSeat(editing.unit()?.label ?? '') }}
          </button>
        }
        @if (rows.removed(); as n) {
          <button type="button" ngToolbarWidget class="lv-btn" (click)="rows.putBackSeats()">
            {{ text.putBack(n) }}
          </button>
        }
        <button
          type="button"
          ngToolbarWidget
          class="lv-btn lv-btn--danger"
          (click)="rows.remove(r.row)"
        >
          <byh-icon name="remove" />{{ text.removeRow(r.row) }}
        </button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowActions {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly rows = inject(RowEditing);
}

/** The rows as a list, for a phone. */
@Component({
  selector: 'byh-row-list',
  imports: [Icon, RowActions, RowForm],
  template: `
    <div class="lv-stack">
      <h2>{{ text.rowsIn(editing.floor().label) }}</h2>
      <ul class="lv-list">
        @for (r of rows.rows(); track r.row) {
          @let open = rows.row()?.row === r.row;
          @let tier = rows.tier(r.tierId);
          <li [class.lv-bad]="editing.problemIds().has(r.seats[0].unitId)">
            <button
              type="button"
              class="lv-pick"
              [attr.aria-expanded]="open"
              (click)="editing.select(open ? null : r.seats[0].unitId)"
            >
              <span class="lv-dot" [attr.data-tier]="tier.index"></span>
              <strong>{{ text.row(r.row) }}</strong>
              <span class="lv-muted lv-small">{{
                text.rowSummary(r.seats.length, tier.label)
              }}</span>
            </button>
            @if (open) {
              <byh-row-form />
              <byh-row-actions />
            }
          </li>
        } @empty {
          <li class="lv-muted">{{ text.noRows }}</li>
        }
      </ul>
      <p class="lv-note"><byh-icon name="info" />{{ text.phone }}</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowList {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly rows = inject(RowEditing);
}

const SHAPES: readonly RowShape[] = ['straight', 'gentle', 'strong', 'angled'];

/** Curves or angles all rows of the open level or stand. */
@Component({
  selector: 'byh-row-shape',
  imports: [ChoiceField],
  template: `
    <byh-choice-field
      [label]="text.shape"
      [choices]="shapes"
      [value]="editing.floor().rowShape ?? 'straight'"
      (changed)="set($any($event))"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowShapeField {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly shapes = SHAPES.map((id) => ({ id, label: this.text.shapes[id] }));

  protected set(shape: RowShape): void {
    this.editing.edit((f) => {
      if (shape === 'straight') delete f.rowShape;
      else f.rowShape = shape;
    });
  }
}

/** Adds several rows behind the last one. */
@Component({
  selector: 'byh-add-rows',
  imports: [ChoiceField, Icon, LandmarkMenu, NumberField],
  template: `
    @let a = adding();
    <section class="lv-panel">
      <h2>{{ text.addRows }}</h2>
      <div class="lv-pair">
        <byh-number-field
          [label]="text.rows"
          [max]="maxRows"
          [value]="a.count"
          (changed)="set({ count: $event })"
        />
        <byh-number-field
          [label]="text.seatsInEach"
          [max]="editing.category().limits.seatsPerRow"
          [value]="a.seats"
          (changed)="set({ seats: $event })"
        />
        <byh-choice-field
          [label]="rows.tierWord()"
          [choices]="editing.floor().sections"
          [value]="a.tierId"
          (changed)="set({ tierId: $event })"
        />
        <byh-choice-field
          [label]="text.aisles"
          [choices]="rows.aisles"
          [value]="'' + a.aisles"
          (changed)="set({ aisles: $any(+$event) })"
        />
      </div>
      <div class="lv-row">
        <button type="button" class="lv-btn lv-btn--strong" (click)="rows.add(a)">
          <byh-icon name="plus" />{{ text.addSeats(a.count * a.seats) }}
        </button>
        <byh-landmark-menu />
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddRows {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('seatsEditor', SEATS_EDITOR_ENGLISH);
  protected readonly rows = inject(RowEditing);
  protected readonly maxRows = MAX_ROWS;

  private readonly firstTier = computed(() => this.editing.floor().sections[0].id);
  protected readonly adding = linkedSignal({
    source: this.firstTier,
    computation: (tierId) => ({ count: 2, seats: 12, aisles: 1 as Aisles, tierId }),
  });

  protected set(patch: Partial<ReturnType<typeof this.adding>>): void {
    this.adding.update((a) => ({ ...a, ...patch }));
  }
}
