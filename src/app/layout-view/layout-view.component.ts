import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import type { Landmark, LayoutFloor, LayoutUnit, UnitStatus } from '../core/models';
import { SEAT_GAP, SEAT_SIZE, seatMarks } from './seats';

/** How far an item moved, in grid units. For seats, the ID is `row:` and the row letter. */
export interface ItemMove {
  id: string;
  dx: number;
  dy: number;
}

interface Drag {
  id: string;
  /** Where the pointer went down, in grid units. */
  from: { x: number; y: number };
  /** How far the item has moved, in whole grid units. */
  x: number;
  y: number;
}

const TIER_COLOURS = 6;

const STATUS_TEXT: Record<UnitStatus, string> = {
  available: 'free',
  selected: 'selected',
  booked: 'booked',
  closed: 'closed',
};

/** Draws one floor of a table plan, space plan or seat map. With `editable`, items can be dragged or moved with the arrow keys. */
@Component({
  selector: 'app-layout-view',
  templateUrl: './layout-view.component.svg',
  styleUrl: './layout-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutViewComponent {
  readonly floor = input.required<LayoutFloor>();
  readonly statuses = input<Record<string, UnitStatus>>({});
  readonly selectedId = input<string | null>(null);
  readonly problemIds = input<ReadonlySet<string>>(new Set());
  readonly editable = input(false);
  /** A photo to trace over. It is never part of the layout. */
  readonly backdrop = input<string | null>(null);

  /** Lets a partner choose sold and held seats too. */
  readonly pickAny = input(false);
  /** What a closed unit is called here, such as "held back". */
  readonly closedText = input('');

  readonly pick = output<string | null>();
  readonly moved = output<ItemMove>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly drag = signal<Drag | null>(null);

  protected readonly gap = SEAT_GAP;
  protected readonly seatSize = SEAT_SIZE;

  protected readonly units = computed(() =>
    this.floor().units.map((u) => {
      const at = this.position(this.dragId(u), u);
      const status = this.statuses()[u.unitId] ?? 'available';
      return {
        ...u,
        ...at,
        status,
        seatsAt: u.shape === 'space' || u.shape === 'seat' ? [] : seatMarks(u),
        number: u.row ? u.label.slice(u.row.length) : u.label,
        tier: this.tierIndex().get(u.sectionId) ?? 0,
        fontSize: Math.min(1.15, (u.w * 1.45) / Math.max(1, u.label.length)),
        text: this.describe(u, status),
      };
    }),
  );
  protected readonly landmarks = computed(() =>
    this.floor().landmarks.map((l) => ({ ...l, ...this.position(l.id, l) })),
  );

  /** Each tier keeps one colour, in the order the sections are listed. */
  private readonly tierIndex = computed(
    () => new Map(this.floor().sections.map((s, i) => [s.id, i % TIER_COLOURS])),
  );
  protected readonly selectedRow = computed(
    () => this.floor().units.find((u) => u.unitId === this.selectedId())?.row ?? null,
  );
  /** The row letter at both ends of every row of seats. */
  protected readonly rowMarks = computed(() => {
    const rows = new Map<string, { row: string; from: number; to: number; y: number }>();
    for (const u of this.units()) {
      if (!u.row) continue;
      const r = rows.get(u.row);
      rows.set(u.row, {
        row: u.row,
        y: u.y,
        from: Math.min(r?.from ?? u.x, u.x),
        to: Math.max(r?.to ?? 0, u.x + u.w),
      });
    }
    return [...rows.values()];
  });

  /** The format stores sections by name only, so each label sits above its topmost tables. */
  protected readonly sectionLabels = computed(() =>
    this.floor()
      .sections.map((s) => {
        const inside = this.floor().units.filter((u) => u.sectionId === s.id);
        const top = inside.sort((a, b) => a.y - b.y || a.x - b.x)[0];
        return {
          ...s,
          // Spaces can sit side by side, so their label lines up with the topmost one.
          x: top?.shape === 'space' ? top.x + 0.1 : 1,
          y: (top?.y ?? 0) - (top?.shape === 'space' || top?.shape === 'seat' ? 0.6 : 0.9),
          used: inside.length > 0,
        };
      })
      .filter((s) => s.used),
  );

  protected choose(id: string, status: UnitStatus): void {
    if (this.editable() || this.pickAny() || status === 'available' || status === 'selected')
      this.pick.emit(id);
  }

  protected startDrag(event: PointerEvent, id: string, item: LayoutUnit | Landmark): void {
    if (!this.editable() || event.button !== 0) return;
    event.stopPropagation();
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    const p = this.toGrid(event);
    // Seats move with their whole row.
    const dragId = 'unitId' in item ? this.dragId(item) : id;
    this.drag.set({ id: dragId, from: { x: p.x, y: p.y }, x: 0, y: 0 });
    this.pick.emit(id);
  }

  protected moveDrag(event: PointerEvent): void {
    const d = this.drag();
    if (!d) return;
    const p = this.toGrid(event);
    const next = this.clamp(d.id, Math.round(p.x - d.from.x), Math.round(p.y - d.from.y));
    if (next.x !== d.x || next.y !== d.y) this.drag.set({ ...d, ...next });
  }

  protected endDrag(): void {
    const d = this.drag();
    if (!d) return;
    this.drag.set(null);
    if (d.x || d.y) this.moved.emit({ id: d.id, dx: d.x, dy: d.y });
  }

  protected cancelDrag(): void {
    this.drag.set(null);
  }

  protected onKey(event: KeyboardEvent, id: string, status: UnitStatus): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.choose(id, status);
      return;
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ];
    if (!step || !this.editable()) return;
    const unit = this.floor().units.find((u) => u.unitId === id);
    const dragId = unit ? this.dragId(unit) : id;
    event.preventDefault();
    const next = this.clamp(dragId, step[0], step[1]);
    if (next.x || next.y) this.moved.emit({ id: dragId, dx: next.x, dy: next.y });
  }

  private describe(u: LayoutUnit, status: UnitStatus): string {
    const state =
      this.closedText() && status === 'closed' ? this.closedText() : STATUS_TEXT[status];
    if (u.shape === 'space')
      return `${u.label || 'Space without a name'}, up to ${u.seats} guests, ${state}`;
    if (u.shape === 'seat') {
      const tier = this.floor().sections.find((s) => s.id === u.sectionId)?.label ?? 'no tier';
      return `Seat ${u.label}, ${tier}, ${status === 'booked' ? 'sold' : state}`;
    }
    return `Table ${u.label || 'without a number'}, ${u.seats} ${u.seats === 1 ? 'seat' : 'seats'}, ${state}`;
  }

  private dragId(u: LayoutUnit): string {
    return u.row ? `row:${u.row}` : u.unitId;
  }

  private position(id: string, item: { x: number; y: number }): { x: number; y: number } {
    const d = this.drag();
    return d?.id === id ? { x: item.x + d.x, y: item.y + d.y } : { x: item.x, y: item.y };
  }

  /** Keeps a move inside the floor. A row is limited by its outermost seats. */
  private clamp(id: string, dx: number, dy: number): { x: number; y: number } {
    const f = this.floor();
    const items = [
      ...f.units.filter((u) => this.dragId(u) === id),
      ...f.landmarks.filter((l) => l.id === id),
    ];
    const limit = (move: number, low: number, high: number) =>
      Math.max(-Math.floor(low), Math.min(move, Math.floor(high))) || 0;
    return {
      x: limit(
        dx,
        Math.min(...items.map((i) => i.x)),
        f.width - Math.max(...items.map((i) => i.x + i.w)),
      ),
      y: limit(
        dy,
        Math.min(...items.map((i) => i.y)),
        f.height - Math.max(...items.map((i) => i.y + i.h)),
      ),
    };
  }

  private toGrid(event: PointerEvent): { x: number; y: number } {
    const matrix = this.svg().nativeElement.getScreenCTM()!.inverse();
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  }
}
