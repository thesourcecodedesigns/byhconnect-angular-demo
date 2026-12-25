import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { fromEvent, map } from 'rxjs';

import {
  type LayoutProblem,
  MAX_LABEL,
  allUnits,
  boxesOverlap,
} from '../../core/data/layout-checks';
import { LAYOUT_TEMPLATES, layoutFromCounts } from '../../core/data/layout-templates';
import { newId } from '../../core/ids';
import type {
  Landmark,
  LandmarkKind,
  Layout,
  LayoutFloor,
  LayoutUnit,
  UnitShape,
} from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { ToastService } from '../../core/services/toast.service';
import { type ItemMove, LayoutViewComponent } from '../../layout-view/layout-view.component';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

const LANDMARKS: { kind: LandmarkKind; label: string; w: number; h: number }[] = [
  { kind: 'entrance', label: 'Entrance', w: 6, h: 1 },
  { kind: 'bar', label: 'Bar', w: 8, h: 3 },
  { kind: 'window', label: 'Windows', w: 12, h: 2 },
  { kind: 'pool', label: 'Pool', w: 12, h: 5 },
  { kind: 'stage', label: 'Stage', w: 10, h: 4 },
  { kind: 'kitchen', label: 'Kitchen', w: 8, h: 4 },
  { kind: 'restroom', label: 'Restrooms', w: 5, h: 3 },
];

const HISTORY_LIMIT = 50;

/** Draws a property's draft table plan. Every change is saved to the draft at once. */
@Component({
  selector: 'app-layout-editor',
  imports: [
    DatePipe,
    IconComponent,
    LayoutViewComponent,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    MatSelectModule,
  ],
  templateUrl: './layout-editor.component.html',
  styleUrl: './layout-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class LayoutEditorComponent {
  readonly propertyId = input.required<string>();

  private readonly service = inject(BookingViewService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly templates = LAYOUT_TEMPLATES;
  protected readonly landmarkKinds = LANDMARKS;
  protected readonly maxLabel = MAX_LABEL;

  protected readonly view = computed(() => this.service.forProperty(this.propertyId()));
  protected readonly draft = computed(() => this.view()?.draft ?? null);
  private readonly undoStack = signal<Layout[]>([]);
  private readonly redoStack = signal<Layout[]>([]);
  protected readonly canUndo = computed(() => this.undoStack().length > 0);
  protected readonly canRedo = computed(() => this.redoStack().length > 0);

  protected readonly floorId = linkedSignal<string, string>({
    source: this.propertyId,
    computation: () => '',
  });
  protected readonly floor = computed(() => {
    const floors = this.draft()?.floors ?? [];
    return floors.find((f) => f.id === this.floorId()) ?? floors[0] ?? null;
  });
  protected readonly selectedId = signal<string | null>(null);
  protected readonly unit = computed(
    () => this.floor()?.units.find((u) => u.unitId === this.selectedId()) ?? null,
  );
  protected readonly landmark = computed(
    () => this.floor()?.landmarks.find((l) => l.id === this.selectedId()) ?? null,
  );

  readonly problems = computed<LayoutProblem[]>(() => {
    const view = this.view();
    return view ? this.service.problems(view, view.draft) : [];
  });
  protected readonly problemIds = computed(
    () => new Set(this.problems().flatMap((p) => (p.itemId ? [p.itemId] : []))),
  );

  /** The photo stays in memory only. Guests never see it. */
  protected readonly backdrop = signal<string | null>(null);

  // Dragging needs room, so phones get a list of tables instead.
  private readonly narrow = window.matchMedia('(max-width: 47.99rem)');
  protected readonly isPhone = toSignal(
    fromEvent<MediaQueryListEvent>(this.narrow, 'change').pipe(map((e) => e.matches)),
    {
      initialValue: this.narrow.matches,
    },
  );

  protected readonly counts = signal([
    { seats: 2, count: 4 },
    { seats: 4, count: 4 },
    { seats: 6, count: 0 },
  ]);
  protected readonly countTotal = computed(() =>
    this.counts().reduce((sum, c) => sum + c.count, 0),
  );

  // Starting a plan ------------------------------------------------------

  protected useTemplate(id: string): void {
    const template = LAYOUT_TEMPLATES.find((t) => t.id === id)!;
    this.service.create(this.propertyId(), template.build(newId('t')));
  }

  protected setCount(seats: number, value: string): void {
    const count = Math.max(0, Math.min(40, Math.floor(Number(value) || 0)));
    this.counts.update((list) => list.map((c) => (c.seats === seats ? { ...c, count } : c)));
  }

  protected useCounts(): void {
    this.service.create(this.propertyId(), layoutFromCounts(newId('t'), this.counts()));
  }

  // Editing --------------------------------------------------------------

  protected undo(): void {
    this.step(this.undoStack, this.redoStack);
  }

  protected redo(): void {
    this.step(this.redoStack, this.undoStack);
  }

  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || !this.view()) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
    } else if (
      (event.key === 'Delete' || event.key === 'Backspace') &&
      target.closest('app-layout-view') &&
      this.selectedId()
    ) {
      event.preventDefault();
      this.remove();
    }
  }

  protected openFloor(id: string): void {
    this.floorId.set(id);
    this.selectedId.set(null);
  }

  protected openProblem(p: LayoutProblem): void {
    this.floorId.set(p.floorId);
    this.selectedId.set(p.itemId);
  }

  protected addFloor(): void {
    const floors = this.draft()!.floors;
    let n = floors.length + 1;
    while (floors.some((f) => f.id === `${n}F`)) n++;
    const id = `${n}F`;
    this.commit((d) => {
      d.floors.push({
        id,
        label: id,
        width: 24,
        height: 26,
        landmarks: [
          { id: newId('l'), kind: 'entrance', label: 'Entrance', x: 9, y: 24, w: 6, h: 1 },
        ],
        sections: [{ id: 'standard', label: 'Standard section' }],
        units: [],
      });
    });
    this.openFloor(id);
  }

  protected async removeFloor(): Promise<void> {
    const floor = this.floor()!;
    if (floor.units.length) {
      const ok = await this.confirm.ask({
        title: `Remove floor ${floor.label}?`,
        body: `Its ${floor.units.length} tables are removed from the draft. You can undo this.`,
        action: 'Remove floor',
        danger: true,
      });
      if (!ok) return;
    }
    this.commit((d) => void (d.floors = d.floors.filter((f) => f.id !== floor.id)));
    this.openFloor('');
  }

  protected addTables(count: number, seats: number, shape: UnitShape): void {
    const ids: string[] = [];
    this.editFloor((floor, layout) => {
      const used = new Set(allUnits(layout).map((u) => u.label));
      for (let i = 0; i < count; i++) {
        const w = shape === 'long' ? 8 : 4;
        const at = this.freeSpot(floor, w, 4);
        const unitId = newId('u');
        const label = this.nextLabel(used, floor);
        used.add(label);
        floor.units.push({
          unitId,
          label,
          sectionId: this.unit()?.sectionId ?? floor.sections.at(-1)!.id,
          shape,
          seats,
          ...at,
          w,
          h: 4,
          rotation: 0,
        });
        ids.push(unitId);
      }
    });
    this.selectedId.set(ids[0]);
  }

  protected addLandmark(kind: LandmarkKind): void {
    const spec = LANDMARKS.find((l) => l.kind === kind)!;
    const id = newId('l');
    this.editFloor((floor) => {
      floor.landmarks.push({
        id,
        kind,
        label: spec.label,
        w: spec.w,
        h: spec.h,
        ...this.freeSpot(floor, spec.w, spec.h),
      });
    });
    this.selectedId.set(id);
  }

  protected addSection(label: string): boolean {
    const name = label.trim();
    if (!name) return false;
    const id = newId('s');
    this.editFloor((floor) => {
      floor.sections.push({ id, label: name });
      const unit = floor.units.find((u) => u.unitId === this.selectedId());
      if (unit) unit.sectionId = id;
    });
    return true;
  }

  protected renameSection(id: string, label: string): void {
    const name = label.trim();
    if (name)
      this.editFloor((floor) => void (floor.sections.find((s) => s.id === id)!.label = name));
  }

  protected removeSection(id: string): void {
    this.editFloor((floor) => {
      floor.sections = floor.sections.filter((s) => s.id !== id);
      for (const u of floor.units) if (u.sectionId === id) u.sectionId = floor.sections[0].id;
    });
  }

  protected move(m: ItemMove): void {
    this.editFloor((floor) => {
      const item =
        floor.units.find((u) => u.unitId === m.id) ?? floor.landmarks.find((l) => l.id === m.id);
      if (item) Object.assign(item, { x: m.x, y: m.y });
    });
  }

  protected editUnit(id: string, patch: Partial<LayoutUnit>): void {
    this.editFloor((floor) => {
      const unit = floor.units.find((u) => u.unitId === id)!;
      Object.assign(unit, patch);
      if (patch.shape) {
        const size = patch.shape === 'long' ? { w: 8, h: 4 } : { w: 4, h: 4 };
        Object.assign(unit, size);
        this.keepInside(unit, floor);
      }
    });
  }

  protected setSeats(id: string, value: string): void {
    this.editUnit(id, { seats: Math.max(0, Math.min(24, Math.floor(Number(value) || 0))) });
  }

  protected editLandmark(id: string, patch: Partial<Landmark>): void {
    this.editFloor((floor) => {
      const landmark = floor.landmarks.find((l) => l.id === id)!;
      Object.assign(landmark, patch);
      landmark.w = Math.max(1, Math.min(floor.width, Math.floor(landmark.w) || 1));
      landmark.h = Math.max(1, Math.min(floor.height, Math.floor(landmark.h) || 1));
      this.keepInside(landmark, floor);
    });
  }

  protected turn(): void {
    this.editFloor((floor) => {
      const item =
        floor.units.find((u) => u.unitId === this.selectedId()) ??
        floor.landmarks.find((l) => l.id === this.selectedId());
      if (!item) return;
      [item.w, item.h] = [item.h, item.w];
      this.keepInside(item, floor);
    });
  }

  protected duplicate(): void {
    const source = this.unit();
    if (!source) return;
    const unitId = newId('u');
    this.editFloor((floor, layout) => {
      const label = this.nextLabel(new Set(allUnits(layout).map((u) => u.label)), floor);
      floor.units.push({ ...source, unitId, label, ...this.freeSpot(floor, source.w, source.h) });
    });
    this.selectedId.set(unitId);
  }

  protected remove(id = this.selectedId()): void {
    this.editFloor((floor) => {
      floor.units = floor.units.filter((u) => u.unitId !== id);
      floor.landmarks = floor.landmarks.filter((l) => l.id !== id);
    });
    this.selectedId.set(null);
  }

  protected resizeFloor(height: number): void {
    this.editFloor((floor) => void (floor.height = Math.max(12, Math.min(80, height))));
  }

  protected trace(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.show('Choose a photo, such as a JPG or PNG file');
      return;
    }
    this.clearTrace();
    this.backdrop.set(URL.createObjectURL(file));
  }

  protected clearTrace(): void {
    const url = this.backdrop();
    if (url) URL.revokeObjectURL(url);
    this.backdrop.set(null);
  }

  /** Forgets undo steps, for example after an earlier version is restored. */
  resetHistory(): void {
    this.undoStack.set([]);
    this.redoStack.set([]);
    this.selectedId.set(null);
  }

  private step(from: typeof this.undoStack, to: typeof this.undoStack): void {
    const target = from().at(-1);
    if (!target) return;
    to.update((s) => [...s, this.draft()!]);
    from.update((s) => s.slice(0, -1));
    this.service.saveDraft(this.propertyId(), target);
  }

  private commit(change: (draft: Layout) => void): void {
    const before = this.draft()!;
    const next = structuredClone(before);
    change(next);
    this.undoStack.update((s) => [...s.slice(1 - HISTORY_LIMIT), before]);
    this.redoStack.set([]);
    this.service.saveDraft(this.propertyId(), next);
  }

  private editFloor(change: (floor: LayoutFloor, layout: Layout) => void): void {
    const id = this.floor()!.id;
    this.commit((layout) =>
      change(
        layout.floors.find((f) => f.id === id)!,
        layout,
      ),
    );
  }

  private keepInside(
    item: { x: number; y: number; w: number; h: number },
    floor: LayoutFloor,
  ): void {
    item.x = Math.max(0, Math.min(item.x, floor.width - item.w));
    item.y = Math.max(0, Math.min(item.y, floor.height - item.h));
  }

  /** The first clear space with a one-square gap. The floor grows when it is full. */
  private freeSpot(floor: LayoutFloor, w: number, h: number): { x: number; y: number } {
    const items = [...floor.units, ...floor.landmarks];
    for (let y = 1; ; y++) {
      if (y + h > floor.height) floor.height = y + h + 1;
      for (let x = 1; x + w <= floor.width; x++) {
        if (!items.some((i) => boxesOverlap({ x: x - 1, y: y - 1, w: w + 2, h: h + 2 }, i)))
          return { x, y };
      }
    }
  }

  private nextLabel(used: ReadonlySet<string>, floor: LayoutFloor): string {
    const numbers = floor.units.map((u) => Number(u.label)).filter(Number.isFinite);
    const floorNumber = parseInt(floor.id, 10) || 1;
    let n = numbers.length ? Math.max(...numbers) + 1 : used.size ? floorNumber * 100 + 1 : 1;
    while (used.has(String(n))) n++;
    return String(n);
  }
}
