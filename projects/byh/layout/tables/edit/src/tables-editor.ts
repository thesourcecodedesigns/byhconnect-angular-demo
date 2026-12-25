import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  type LayoutFloor,
  type LayoutUnit,
  type UnitShape,
  allUnits,
  freeSpot,
  keepInside,
  layoutText,
  newId,
  resizeItem,
  turnItem,
} from '@byh/layout';
import {
  AddName,
  ChoiceField,
  EditorFrame,
  FloorLength,
  FloorTabs,
  Icon,
  LAYOUT_EDITING,
  LandmarkMenu,
  Menu,
  NumberField,
  type OpenItem,
  TextField,
} from '@byh/layout/editor';
import type { ItemMove } from '@byh/layout/viewer';

import { TABLES_EDITOR_ENGLISH } from './english';

const SHAPES = ['square', 'round', 'long'] as const;

const GRIDS: { id: string; count: number; seats: number; shape: UnitShape }[] = [
  { id: 'twos', count: 4, seats: 2, shape: 'square' },
  { id: 'fours', count: 4, seats: 4, shape: 'square' },
  { id: 'round', count: 8, seats: 2, shape: 'round' },
  { id: 'long', count: 2, seats: 8, shape: 'long' },
];

const sizeOf = (shape: UnitShape) => (shape === 'long' ? { w: 8, h: 4 } : { w: 4, h: 4 });

/** Changes the floors, tables and sections of a restaurant, or the spaces of a hall. */
@Component({
  selector: 'byh-tables-editor',
  imports: [
    AddName,
    ChoiceField,
    EditorFrame,
    FloorLength,
    FloorTabs,
    Icon,
    LandmarkMenu,
    Menu,
    NumberField,
    TextField,
    Toolbar,
    ToolbarWidget,
  ],
  templateUrl: './tables-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablesEditor {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('tablesEditor', TABLES_EDITOR_ENGLISH);
  protected readonly shapes = SHAPES.map((id) => ({ id, label: this.text.shapes[id] }));
  protected readonly grids = GRIDS.map(({ id, count, seats, shape }) => ({
    id,
    label: this.text.grid(count, seats, shape),
  }));
  protected readonly isSpaces = computed(() => this.editing.category().viewType === 'spacePlan');
  protected readonly words = computed(() =>
    this.isSpaces()
      ? { label: this.text.name, seats: this.text.guests, section: this.text.spaceSectionExample }
      : { label: this.text.number, seats: this.text.seats, section: this.text.sectionExample },
  );
  protected readonly limits = computed(() => this.editing.category().limits);

  protected readonly open = computed<OpenItem<'table' | 'space'> | null>(() => {
    const unit = this.editing.unit();
    if (!unit) return null;
    const name = this.isSpaces() ? unit.label : this.text.tableInText(unit.label);
    return {
      title: this.isSpaces() ? unit.label : this.text.table(unit.label),
      name,
      item: unit,
      menu: [
        { label: this.text.duplicate, icon: 'copy', run: () => this.duplicate(unit) },
        ...(unit.shape === 'long' || this.isSpaces()
          ? [{ label: this.text.turn, icon: 'turn' as const, run: () => this.turn(unit.unitId) }]
          : []),
        {
          label: this.text.removeNamed(name),
          icon: 'remove',
          danger: true,
          run: () => this.remove(unit.unitId),
        },
      ],
      edit: (patch) => this.editUnit(unit.unitId, patch),
    };
  });

  protected addFloor(): void {
    const { floors } = this.editing.layout();
    let n = floors.length + 1;
    while (floors.some((f) => f.id === `${n}F`)) n++;
    const id = `${n}F`;
    this.editing.commit((d) => {
      d.floors.push({
        id,
        label: id,
        width: 24,
        height: 26,
        landmarks: [
          { id: newId('l'), kind: 'entrance', label: this.text.entrance, x: 9, y: 24, w: 6, h: 1 },
        ],
        sections: [
          this.isSpaces()
            ? { id: 'indoor', label: this.text.firstSpaceSection }
            : { id: 'standard', label: this.text.firstSection },
        ],
        units: [],
      });
    });
    this.editing.openFloor(id);
  }

  protected addGrid(id: string): void {
    const { count, seats, shape } = GRIDS.find((g) => g.id === id)!;
    this.addTables(count, seats, shape);
  }

  protected addTables(count: number, seats: number, shape: UnitShape): void {
    const ids: string[] = [];
    const sectionId = this.editing.unit()?.sectionId;
    this.editing.edit((floor, layout) => {
      const used = new Set(allUnits(layout).map((u) => u.label));
      for (let i = 0; i < count; i++) {
        const size = sizeOf(shape);
        const unitId = newId('u');
        const label = this.nextNumber(used, floor);
        used.add(label);
        floor.units.push({
          unitId,
          label,
          sectionId: sectionId ?? floor.sections.at(-1)!.id,
          shape,
          seats,
          ...freeSpot(floor, size.w, size.h),
          ...size,
          rotation: 0,
        });
        ids.push(unitId);
      }
    });
    this.editing.open(ids[0]);
  }

  protected addSpace(): void {
    const unitId = newId('u');
    const sectionId = this.editing.unit()?.sectionId;
    this.editing.edit((floor, layout) => {
      const used = new Set(allUnits(layout).map((u) => u.label));
      let n = 1;
      while (used.has(this.text.newSpace(n))) n++;
      floor.units.push({
        unitId,
        label: this.text.newSpace(n),
        sectionId: sectionId ?? floor.sections[0].id,
        shape: 'space',
        seats: 20,
        ...freeSpot(floor, 7, 5),
        w: 7,
        h: 5,
        rotation: 0,
      });
    });
    this.editing.open(unitId);
  }

  protected editUnit(id: string, { w, h, ...patch }: Partial<LayoutUnit>): void {
    this.change(id, (unit, floor) => {
      Object.assign(unit, patch);
      if (patch.shape) {
        Object.assign(unit, sizeOf(patch.shape));
        keepInside(unit, floor);
      }
      if (w || h) resizeItem(unit, floor, { w: w ?? unit.w, h: h ?? unit.h });
    });
  }

  protected setShape(id: string, shape: string): void {
    this.editUnit(id, { shape: shape as UnitShape });
  }

  protected turn(id: string): void {
    this.change(id, (unit, floor) => turnItem(unit, floor));
  }

  protected move(m: ItemMove): void {
    this.change(m.id, (unit) => {
      unit.x += m.dx;
      unit.y += m.dy;
    });
  }

  protected duplicate(source: LayoutUnit): void {
    const unitId = newId('u');
    this.editing.edit((floor, layout) => {
      const used = new Set(allUnits(layout).map((u) => u.label));
      const label = this.isSpaces()
        ? this.copyName(source.label, used)
        : this.nextNumber(used, floor);
      floor.units.push({ ...source, unitId, label, ...freeSpot(floor, source.w, source.h) });
    });
    this.editing.open(unitId);
  }

  /** Copies several units, and keeps how they stand to each other. */
  protected copyAll(sources: readonly LayoutUnit[]): void {
    const x = Math.min(...sources.map((u) => u.x));
    const y = Math.min(...sources.map((u) => u.y));
    const w = Math.max(...sources.map((u) => u.x + u.w)) - x;
    const h = Math.max(...sources.map((u) => u.y + u.h)) - y;
    const ids: string[] = [];
    this.editing.edit((floor, layout) => {
      const used = new Set(allUnits(layout).map((u) => u.label));
      const spot = freeSpot(floor, w, h);
      for (const source of sources) {
        const unitId = newId('u');
        const label = this.isSpaces()
          ? this.copyName(source.label, used)
          : this.nextNumber(used, floor);
        used.add(label);
        floor.units.push({
          ...source,
          unitId,
          label,
          x: source.x - x + spot.x,
          y: source.y - y + spot.y,
        });
        ids.push(unitId);
      }
    });
    this.editing.selectAll(ids);
  }

  protected remove(id = this.editing.selectedId()): void {
    this.editing.edit((f) => void (f.units = f.units.filter((u) => u.unitId !== id)));
    this.editing.select(null);
  }

  protected removeFloor(): void {
    this.editing.removeFloor(
      this.text.askRemoveFloor(this.editing.floor().label),
      this.text.confirmRemoveFloor,
    );
  }

  protected addSection(label: string): void {
    const id = newId('s');
    const unitId = this.editing.selectedId();
    this.editing.edit((floor) => {
      floor.sections.push({ id, label });
      const unit = floor.units.find((u) => u.unitId === unitId);
      if (unit) unit.sectionId = id;
    });
  }

  protected renameSection(id: string, label: string): void {
    this.editing.edit((f) => void (f.sections.find((s) => s.id === id)!.label = label));
  }

  protected removeSection(id: string): void {
    this.editing.edit((floor) => {
      floor.sections = floor.sections.filter((s) => s.id !== id);
      for (const u of floor.units) if (u.sectionId === id) u.sectionId = floor.sections[0].id;
    });
  }

  private change(id: string, change: (unit: LayoutUnit, floor: LayoutFloor) => void): void {
    this.editing.edit((floor) =>
      change(
        floor.units.find((u) => u.unitId === id)!,
        floor,
      ),
    );
  }

  private nextNumber(used: ReadonlySet<string>, floor: LayoutFloor): string {
    const numbers = floor.units.map((u) => Number(u.label)).filter(Number.isFinite);
    const floorNumber = parseInt(floor.id, 10) || 1;
    let n = numbers.length ? Math.max(...numbers) + 1 : used.size ? floorNumber * 100 + 1 : 1;
    while (used.has(String(n))) n++;
    return String(n);
  }

  /** "Terrace copy", or "Terrace copy 2" when that is taken. */
  private copyName(label: string, used: ReadonlySet<string>): string {
    const name = (n: number) => this.text.copyOf(label, n, this.limits().label);
    let n = 1;
    while (used.has(name(n))) n++;
    return name(n);
  }
}
