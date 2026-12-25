import { Injectable, computed, inject } from '@angular/core';
import { type Edge, alignItems } from '@byh/layout';

import { LAYOUT_EDITING } from './layout-editing';

export const EDGES: readonly { id: Edge; label: string }[] = [
  { id: 'left', label: 'Left edges' },
  { id: 'right', label: 'Right edges' },
  { id: 'top', label: 'Top edges' },
  { id: 'bottom', label: 'Bottom edges' },
];

/** What can be done with several items that are selected together. The frame of the editor provides it. */
@Injectable()
export class GroupEditing {
  private readonly editing = inject(LAYOUT_EDITING);

  readonly on = computed(() => this.editing.group().size > 0);
  readonly units = computed(() =>
    this.editing.floor().units.filter((u) => this.editing.group().has(u.unitId)),
  );
  private readonly landmarks = computed(() =>
    this.editing.floor().landmarks.filter((l) => this.editing.group().has(l.id)),
  );
  readonly unitIds = computed(() => this.units().map((u) => u.unitId));

  /** Such as "3 tables" or "2 tables and 1 landmark". */
  readonly title = computed(() => {
    const { one, many } = this.editing.category().words;
    const count = (n: number, single: string, plural: string) =>
      n ? [`${n} ${n === 1 ? single : plural}`] : [];
    return [
      ...count(this.units().length, one, many),
      ...count(this.landmarks().length, 'landmark', 'landmarks'),
    ].join(' and ');
  });

  /** The rows of the seats that are selected. Empty for tables and spaces. */
  readonly rows = computed(() => [...new Set(this.units().flatMap((u) => u.row ?? []))]);
  /** Rows have a place of their own, so only tables, spaces and landmarks can be lined up. */
  readonly canAlign = computed(() => !this.rows().length);
  /** Every seat of these rows is selected. */
  readonly hasWholeRows = computed(() => {
    const rows = new Set(this.rows());
    return this.editing
      .floor()
      .units.every((u) => !u.row || !rows.has(u.row) || this.editing.group().has(u.unitId));
  });

  /** The section they are all in, or empty when they differ. A row has one tier, so its seats count together. */
  readonly sectionId = computed(() => {
    const used = new Set(this.units().map((u) => u.sectionId));
    return used.size === 1 ? [...used][0] : '';
  });
  readonly sectionWord = computed(() =>
    !this.rows().length
      ? 'Section'
      : this.editing.floor().stand
        ? 'Category of rows'
        : 'Tier of rows',
  );

  /** All of them are out of service. */
  readonly out = computed(() => {
    const { units } = this.editing.outOfService();
    return this.unitIds().every((id) => Object.hasOwn(units, id));
  });
  /** While the whole floor is out, one item of it cannot be used either way. */
  readonly canDisable = computed(
    () =>
      !!this.units().length &&
      !Object.hasOwn(this.editing.outOfService().floors, this.editing.floor().id),
  );

  selectWholeRows(): void {
    const rows = new Set(this.rows());
    this.editing.selectAll(
      this.editing.floor().units.flatMap((u) => (u.row && rows.has(u.row) ? [u.unitId] : [])),
      true,
    );
  }

  setSection(id: string): void {
    const rows = new Set(this.rows());
    const ids = new Set(this.unitIds());
    this.editing.edit((f) => {
      for (const u of f.units)
        if (ids.has(u.unitId) || (u.row && rows.has(u.row))) u.sectionId = id;
    });
  }

  align(edge: string): void {
    const ids = this.editing.group();
    this.editing.edit((f) =>
      alignItems(
        [...f.units.filter((u) => ids.has(u.unitId)), ...f.landmarks.filter((l) => ids.has(l.id))],
        edge as Edge,
      ),
    );
  }

  remove(): void {
    const ids = this.editing.group();
    this.editing.edit((f) => {
      f.units = f.units.filter((u) => !ids.has(u.unitId));
      f.landmarks = f.landmarks.filter((l) => !ids.has(l.id));
    });
    this.editing.select(null);
  }
}
