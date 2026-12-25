import {
  Directive,
  type ElementRef,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import {
  type Landmark,
  type LayoutUnit,
  type UnitStatus,
  isOutOfService,
  placementOf,
} from '@byh/layout';

import { type Stop, focusItem, itemOf, stopAfter } from './arrows';
import { LAYOUT_VIEW, isRightClick } from './layout-view';

interface Point {
  x: number;
  y: number;
}

interface Drag {
  id: string;
  /** Everything that moves along, when several items are selected. */
  ids: ReadonlySet<string>;
  /** The item is one of several that are selected. A click without a drag then selects only this one. */
  among: boolean;
  /** The unit or landmark under the pointer. For a seat, `id` is its row. */
  itemId: string;
  /** Where the pointer went down, in grid units. */
  from: Point;
  /** How far the item has moved, in whole grid units. */
  x: number;
  y: number;
}

/** A box that is being drawn around items. */
interface Marquee {
  from: Point;
  to: Point;
  add: boolean;
}

/** A smaller box, in grid units, is a click. */
const SMALLEST_BOX = 0.3;

/** What the drawings of one floor share: landmarks, choosing, dragging and the keyboard. */
@Directive()
export abstract class FloorDrawing {
  protected readonly view = inject(LAYOUT_VIEW);
  protected readonly floor = this.view.floor;
  protected readonly editable = this.view.editable;
  protected readonly selectedId = this.view.selectedId;

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  /** Two fingers zoom, so they end a drag without moving anything. */
  private readonly drag = linkedSignal<number, Drag | null>({
    source: this.view.pinches,
    computation: () => null,
  });
  private readonly marquee = linkedSignal<number, Marquee | null>({
    source: this.view.pinches,
    computation: () => null,
  });
  /** The box that is being drawn, in grid units. */
  protected readonly box = computed(() => {
    const m = this.marquee();
    return (
      m && {
        x: Math.min(m.from.x, m.to.x),
        y: Math.min(m.from.y, m.to.y),
        w: Math.abs(m.to.x - m.from.x),
        h: Math.abs(m.to.y - m.from.y),
      }
    );
  });
  private readonly placement = computed(() => placementOf(this.floor()));
  /** The height of the drawing, in grid units. */
  protected readonly height = computed(() => this.placement().height);
  /** Some browsers send a click after a drag. */
  private dragged = false;

  /** The units where they are now, also while one is dragged. */
  protected readonly placed = computed(() =>
    this.floor().units.map((u) => ({
      ...u,
      ...this.position(this.dragId(u), u),
      status: this.view.statuses()?.[u.unitId] ?? ('available' as const),
      out: this.isOut(u.unitId),
    })),
  );
  /** Where each unit is drawn. Rows can be curved or angled. */
  protected readonly spots = computed(() => {
    const { seat } = this.placement();
    return new Map(
      this.placed().map((u) => {
        const { x, y, turn } = seat(u);
        const rotate = turn ? ` rotate(${turn} ${u.w / 2} ${u.h / 2})` : '';
        return [u.unitId, { x, y, transform: `translate(${x} ${y})${rotate}` }];
      }),
    );
  });
  protected readonly landmarks = computed(() =>
    this.floor().landmarks.map((l) => {
      const at = { ...l, ...this.position(l.id, l) };
      const { x, y } = this.placement().landmark(at);
      return { ...at, x, y };
    }),
  );

  /** The format stores sections by name only, so each label sits above its topmost units. */
  protected readonly sectionLabels = computed(() =>
    this.floor().sections.flatMap((s) => {
      const top = this.floor()
        .units.filter((u) => u.sectionId === s.id)
        .sort((a, b) => a.y - b.y || a.x - b.x)[0];
      // Spaces can sit side by side, so their label lines up with the topmost one.
      if (!top) return [];
      const at = {
        x: top.shape === 'space' ? top.x + 0.1 : 1,
        y: top.y - (top.shape === 'space' || top.shape === 'seat' ? 0.6 : 0.9),
      };
      return [{ ...s, transform: this.textAt(at) }];
    }),
  );

  /** Puts text at a point of the plan, and turns it with the rows there. */
  protected textAt({ x, y }: Point): string {
    const at = this.placement().seat({ x, y, w: 0, h: 0 });
    return `translate(${at.x} ${at.y})${at.turn ? ` rotate(${at.turn})` : ''}`;
  }

  /** What the arrow keys can reach. Guests cannot choose landmarks. */
  private readonly stops = computed<Stop[]>(() => [
    ...this.floor().units.map(({ unitId: id, x, y, w, h }) => ({ id, x, y, w, h })),
    ...(this.editable() ? this.floor().landmarks : []),
  ]);
  private readonly focused = signal<string | null>(null);
  /** The Tab key stops at one item only: the last one that had the focus, the selected one or the first. */
  protected readonly tabStop = computed(() => {
    const ids = new Set(this.stops().map((s) => s.id));
    const known = [this.focused(), this.selectedId()].find((id) => id !== null && ids.has(id));
    return known ?? this.stops()[0]?.id;
  });
  /** Tells screen readers about the arrow keys. */
  protected readonly help = computed(() =>
    this.editable()
      ? 'Arrow keys go from item to item. Enter opens an item, and Shift and Enter select several. Arrow keys move what is selected, and Escape lets it go.'
      : `Arrow keys go from one ${this.view.category().words.one} to the next.`,
  );

  protected focusIn(event: FocusEvent): void {
    this.focused.set(itemOf(event));
  }

  protected isSelected(id: string): boolean {
    return this.selectedId() === id || this.view.selectedIds().has(id);
  }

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

  /** A click, or Enter or Space. A screen reader clicks without a pointer. */
  protected activate(id: string, status: UnitStatus, event?: MouseEvent): void {
    if (event?.detail && this.dragged) return;
    if (this.editable() && (event?.shiftKey || this.view.selectMany())) {
      // The pointer has done this already when it went down.
      if (!event?.detail) this.view.toggle(id);
      return;
    }
    this.choose(id, status);
    if (this.editable()) this.view.openItem(id);
  }

  /** What a screen reader says about the popover of an item. Null when items do not open one. */
  protected popup(id: string): boolean | null {
    const open = this.view.openId();
    return open === undefined ? null : open === id;
  }

  private isOut(unitId: string): boolean {
    return isOutOfService(this.view.outOfService(), this.floor().id, unitId);
  }

  protected openMenu(event: MouseEvent, id: string): void {
    if (!this.editable() || this.view.openId() === undefined || !isRightClick(event)) return;
    event.preventDefault();
    this.view.openMenu({ id, x: event.clientX, y: event.clientY });
  }

  /** The pointer went down on empty floor. That clears the choice, and may begin a box around items. */
  protected startBox(event: PointerEvent): void {
    if (!this.editable() || event.button !== 0 || event.ctrlKey) return;
    const add = event.shiftKey || this.view.selectMany();
    if (!add) this.view.choose(null);
    // A finger scrolls, unless the partner asked to select several items.
    if (event.pointerType === 'touch' && !this.view.selectMany()) return;
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    const from = this.toGrid(event);
    this.marquee.set({ from, to: from, add });
  }

  private endBox(): void {
    const box = this.box()!;
    const { add } = this.marquee()!;
    this.marquee.set(null);
    if (Math.max(box.w, box.h) < SMALLEST_BOX) return;
    const holds = (x: number, y: number) =>
      x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
    const units = this.floor().units.filter((u) => {
      const { x, y } = this.spots().get(u.unitId)!;
      return holds(x + u.w / 2, y + u.h / 2);
    });
    // Landmarks are often large, so all of one must be inside.
    const landmarks = this.landmarks().filter(
      (l) => holds(l.x, l.y) && holds(l.x + l.w, l.y + l.h),
    );
    this.view.chooseMany({
      ids: [...units.map((u) => u.unitId), ...landmarks.map((l) => l.id)],
      add,
    });
  }

  protected startDrag(event: PointerEvent, id: string, item: LayoutUnit | Landmark): void {
    if (!this.editable() || event.button !== 0 || event.ctrlKey) return;
    event.stopPropagation();
    if (event.shiftKey || this.view.selectMany()) {
      this.view.toggle(id);
      return;
    }
    this.svg().nativeElement.setPointerCapture(event.pointerId);
    // Seats move with their whole row.
    const dragId = 'unitId' in item ? this.dragId(item) : id;
    this.dragged = false;
    const among = this.view.selectedIds().has(id);
    this.drag.set({
      id: dragId,
      ids: this.movingWith(id, dragId),
      among,
      itemId: id,
      from: this.toGrid(event),
      x: 0,
      y: 0,
    });
    if (!among) this.view.choose(id);
  }

  protected moveDrag(event: PointerEvent): void {
    if (this.marquee()) {
      const to = this.toGrid(event);
      this.marquee.update((m) => m && { ...m, to });
      return;
    }
    const d = this.drag();
    if (!d) return;
    const p = this.toGrid(event);
    const next = this.clamp(d.ids, Math.round(p.x - d.from.x), Math.round(p.y - d.from.y));
    if (next.x !== d.x || next.y !== d.y) this.drag.set({ ...d, ...next });
  }

  protected endDrag(): void {
    if (this.marquee()) this.endBox();
    const d = this.drag();
    if (!d) return;
    this.drag.set(null);
    this.dragged = !!(d.x || d.y);
    if (this.dragged) this.moveBy(d.id, d.ids, d.x, d.y);
    else {
      if (d.among) this.view.choose(d.itemId);
      this.view.openItem(d.itemId);
    }
  }

  protected cancelDrag(): void {
    this.drag.set(null);
    this.marquee.set(null);
  }

  /** What moves when this item is moved: everything that is selected with it. */
  private movingWith(id: string, dragId: string): ReadonlySet<string> {
    const ids = this.view.selectedIds();
    if (!ids.has(id)) return new Set([dragId]);
    const { units, landmarks } = this.floor();
    return new Set([
      ...units.filter((u) => ids.has(u.unitId)).map((u) => this.dragId(u)),
      ...landmarks.filter((l) => ids.has(l.id)).map((l) => l.id),
    ]);
  }

  private moveBy(id: string, ids: ReadonlySet<string>, dx: number, dy: number): void {
    this.view.move({ id, dx, dy, ...(ids.size > 1 && { ids: [...ids] }) });
  }

  protected onKey(event: KeyboardEvent, id: string, status: UnitStatus): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (event.shiftKey && this.editable()) this.view.toggle(id);
      else this.activate(id, status);
      return;
    }
    if (event.altKey || event.metaKey) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ];
    if (step && this.editable() && this.isSelected(id)) {
      const unit = this.floor().units.find((u) => u.unitId === id);
      const dragId = unit ? this.dragId(unit) : id;
      event.preventDefault();
      const ids = this.movingWith(id, dragId);
      const next = this.clamp(ids, step[0], step[1]);
      if (next.x || next.y) this.moveBy(dragId, ids, next.x, next.y);
      return;
    }
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    focusItem(this.svg().nativeElement, stopAfter(event.key, this.stops(), id, event.ctrlKey));
  }

  private dragId(u: LayoutUnit): string {
    return u.row ? `row:${u.row}` : u.unitId;
  }

  private position(id: string, item: Point): Point {
    const d = this.drag();
    return d?.ids.has(id) ? { x: item.x + d.x, y: item.y + d.y } : { x: item.x, y: item.y };
  }

  /** Keeps a move inside the floor. A row is limited by its outermost seats. */
  private clamp(ids: ReadonlySet<string>, dx: number, dy: number): Point {
    const f = this.floor();
    const items = [
      ...f.units.filter((u) => ids.has(this.dragId(u))),
      ...f.landmarks.filter((l) => ids.has(l.id)),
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
