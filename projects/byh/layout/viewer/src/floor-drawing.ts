import { Directive, type ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { type Landmark, type LayoutUnit, type UnitStatus, isOutOfService } from '@byh/layout';

import { LAYOUT_VIEW } from './layout-view';

interface Drag {
  id: string;
  /** Where the pointer went down, in grid units. */
  from: { x: number; y: number };
  /** How far the item has moved, in whole grid units. */
  x: number;
  y: number;
}

/** What the drawings of one floor share: landmarks, choosing, dragging and the keyboard. */
@Directive()
export abstract class FloorDrawing {
  protected readonly view = inject(LAYOUT_VIEW);
  protected readonly floor = this.view.floor;
  protected readonly editable = this.view.editable;
  protected readonly selectedId = this.view.selectedId;

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly drag = signal<Drag | null>(null);

  /** The units where they are now, also while one is dragged. */
  protected readonly placed = computed(() =>
    this.floor().units.map((u) => ({
      ...u,
      ...this.position(this.dragId(u), u),
      status: this.view.statuses()?.[u.unitId] ?? ('available' as const),
      out: this.isOut(u.unitId),
    })),
  );
  protected readonly landmarks = computed(() =>
    this.floor().landmarks.map((l) => ({ ...l, ...this.position(l.id, l) })),
  );

  /** The format stores sections by name only, so each label sits above its topmost units. */
  protected readonly sectionLabels = computed(() =>
    this.floor().sections.flatMap((s) => {
      const top = this.floor()
        .units.filter((u) => u.sectionId === s.id)
        .sort((a, b) => a.y - b.y || a.x - b.x)[0];
      // Spaces can sit side by side, so their label lines up with the topmost one.
      return top
        ? [
            {
              ...s,
              x: top.shape === 'space' ? top.x + 0.1 : 1,
              y: top.y - (top.shape === 'space' || top.shape === 'seat' ? 0.6 : 0.9),
            },
          ]
        : [];
    }),
  );

  protected statusWord(status: UnitStatus): string {
    return this.view.category().words.status[status];
  }

  /** The state of a unit in words. Someone may have booked it before it broke. */
  protected stateWord(u: { status: UnitStatus; out: boolean }): string {
    if (!u.out) return this.statusWord(u.status);
    const { outOfService } = this.view.category().words;
    return u.status === 'booked' ? `${this.statusWord(u.status)}, ${outOfService}` : outOfService;
  }

  /** Whether a guest cannot choose this unit. */
  protected blocked(u: { status: UnitStatus; out: boolean }): boolean {
    if (this.editable() || this.view.pickAny()) return false;
    return u.out || u.status === 'booked' || u.status === 'closed';
  }

  protected choose(id: string, status: UnitStatus): void {
    if (!this.blocked({ status, out: this.isOut(id) })) this.view.choose(id);
  }

  private isOut(unitId: string): boolean {
    return isOutOfService(this.view.outOfService(), this.floor().id, unitId);
  }

  /** Clears the choice after a click on empty floor. */
  protected clear(): void {
    if (this.editable()) this.view.choose(null);
  }

  protected startDrag(event: PointerEvent, id: string, item: LayoutUnit | Landmark): void {
    if (!this.editable() || event.button !== 0) return;
    event.stopPropagation();
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    // Seats move with their whole row.
    const dragId = 'unitId' in item ? this.dragId(item) : id;
    this.drag.set({ id: dragId, from: this.toGrid(event), x: 0, y: 0 });
    this.view.choose(id);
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
    if (d.x || d.y) this.view.move({ id: d.id, dx: d.x, dy: d.y });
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
    if (next.x || next.y) this.view.move({ id: dragId, dx: next.x, dy: next.y });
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
