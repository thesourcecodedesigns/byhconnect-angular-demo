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

export interface ItemMove {
  id: string;
  x: number;
  y: number;
}

interface Drag {
  id: string;
  /** Pointer position minus the item's corner, in grid units. */
  dx: number;
  dy: number;
  x: number;
  y: number;
}

const STATUS_TEXT: Record<UnitStatus, string> = {
  available: 'free',
  selected: 'selected',
  booked: 'booked',
  closed: 'closed',
};

/** Draws one floor of a table plan. With `editable`, items can be dragged or moved with the arrow keys. */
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

  readonly pick = output<string | null>();
  readonly moved = output<ItemMove>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly drag = signal<Drag | null>(null);

  protected readonly gap = SEAT_GAP;
  protected readonly seatSize = SEAT_SIZE;

  protected readonly units = computed(() =>
    this.floor().units.map((u) => {
      const at = this.position(u.unitId, u);
      const status = this.statuses()[u.unitId] ?? 'available';
      return {
        ...u,
        ...at,
        status,
        seatsAt: seatMarks(u),
        text: `Table ${u.label || 'without a number'}, ${u.seats} ${u.seats === 1 ? 'seat' : 'seats'}, ${STATUS_TEXT[status]}`,
      };
    }),
  );
  protected readonly landmarks = computed(() =>
    this.floor().landmarks.map((l) => ({ ...l, ...this.position(l.id, l) })),
  );

  /** The format stores sections by name only, so each label sits above its topmost tables. */
  protected readonly sectionLabels = computed(() =>
    this.floor()
      .sections.map((s) => {
        const inside = this.floor().units.filter((u) => u.sectionId === s.id);
        return {
          ...s,
          x: 1,
          y: Math.min(...inside.map((u) => u.y)) - 0.9,
          used: inside.length > 0,
        };
      })
      .filter((s) => s.used),
  );

  protected choose(id: string, status: UnitStatus): void {
    if (this.editable() || status === 'available' || status === 'selected') this.pick.emit(id);
  }

  protected startDrag(event: PointerEvent, id: string, item: LayoutUnit | Landmark): void {
    if (!this.editable() || event.button !== 0) return;
    event.stopPropagation();
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    const p = this.toGrid(event);
    this.drag.set({ id, dx: p.x - item.x, dy: p.y - item.y, x: item.x, y: item.y });
    this.pick.emit(id);
  }

  protected moveDrag(event: PointerEvent): void {
    const d = this.drag();
    if (!d) return;
    const p = this.toGrid(event);
    const next = this.clamp(d.id, Math.round(p.x - d.dx), Math.round(p.y - d.dy));
    if (next.x !== d.x || next.y !== d.y) this.drag.set({ ...d, ...next });
  }

  protected endDrag(): void {
    const d = this.drag();
    if (!d) return;
    this.drag.set(null);
    const item = this.find(d.id);
    if (item && (item.x !== d.x || item.y !== d.y)) this.moved.emit({ id: d.id, x: d.x, y: d.y });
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
    const item = this.find(id);
    if (!step || !item || !this.editable()) return;
    event.preventDefault();
    const next = this.clamp(id, item.x + step[0], item.y + step[1]);
    if (next.x !== item.x || next.y !== item.y) this.moved.emit({ id, ...next });
  }

  private position(id: string, item: { x: number; y: number }): { x: number; y: number } {
    const d = this.drag();
    return d?.id === id ? { x: d.x, y: d.y } : { x: item.x, y: item.y };
  }

  private find(id: string): LayoutUnit | Landmark | undefined {
    return (
      this.floor().units.find((u) => u.unitId === id) ??
      this.floor().landmarks.find((l) => l.id === id)
    );
  }

  private clamp(id: string, x: number, y: number): { x: number; y: number } {
    const item = this.find(id)!;
    const f = this.floor();
    return {
      x: Math.max(0, Math.min(x, f.width - item.w)),
      y: Math.max(0, Math.min(y, f.height - item.h)),
    };
  }

  private toGrid(event: PointerEvent): { x: number; y: number } {
    const matrix = this.svg().nativeElement.getScreenCTM()!.inverse();
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  }
}
