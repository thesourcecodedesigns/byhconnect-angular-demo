import { InjectionToken, type Signal } from '@angular/core';
import type { Layout, LayoutCategory, LayoutFloor, OutOfService, UnitStatus } from '@byh/layout';

/** How far an item moved, in grid units. For seats, the ID is `row:` and the row letter. */
export interface ItemMove {
  id: string;
  dx: number;
  dy: number;
  /** Everything that moved, when several items are selected. */
  ids?: readonly string[];
}

/** The items inside a box that was drawn around them. */
export interface ItemBox {
  ids: readonly string[];
  /** Shift was held, so what was selected before stays selected. */
  add: boolean;
}

/** A right click on an item or a stand, with the place of the pointer in the window. */
export interface ItemMenu {
  id: string;
  x: number;
  y: number;
}

/** Only a mouse opens the menu: a right click, or Ctrl and a click on a Mac. A long touch and the keyboard do not. */
export const isRightClick = (event: MouseEvent): boolean =>
  (event as PointerEvent).pointerType !== 'touch' && (event.button === 2 || event.ctrlKey);

/**
 * Which part of a stadium to show. `auto` shows the stands until `floorId` names one, and then its seats.
 * Other designs have no overview.
 */
export type LayoutPart = 'auto' | 'overview' | 'floor';

/** What a design draws, and what it tells the viewer. */
export interface LayoutView {
  readonly category: Signal<LayoutCategory>;
  readonly layout: Signal<Layout>;
  /** The open floor, level or stand. */
  readonly floor: Signal<LayoutFloor>;
  readonly overview: Signal<boolean>;
  /** The floor `floorId` names, or null while none is chosen. */
  readonly openedId: Signal<string | null>;
  readonly statuses: Signal<Record<string, UnitStatus> | null>;
  /** What is broken or under repair. Guests cannot choose it, whatever its status is. */
  readonly outOfService: Signal<OutOfService>;
  readonly selectedId: Signal<string | null>;
  /** While editing: several items that are selected together. Empty when it is one or none. */
  readonly selectedIds: Signal<ReadonlySet<string>>;
  /** While editing: every click adds an item or takes it away, without holding Shift. */
  readonly selectMany: Signal<boolean>;
  /** The item or stand whose popover is open. Undefined when items do not open one. */
  readonly openId: Signal<string | null | undefined>;
  readonly problemIds: Signal<ReadonlySet<string>>;
  readonly editable: Signal<boolean>;
  readonly pickAny: Signal<boolean>;
  readonly backdrop: Signal<string | null>;
  /** Goes up when two fingers start to zoom. A drag that the first finger began must stop. */
  readonly pinches: Signal<number>;
  choose(id: string | null): void;
  /** While editing: adds an item to the selection, or takes it away. */
  toggle(id: string): void;
  chooseMany(box: ItemBox): void;
  /** An item was clicked, not dragged, while editing. */
  openItem(id: string): void;
  /** An item or stand was right clicked, while `openId` is set. */
  openMenu(menu: ItemMenu): void;
  move(move: ItemMove): void;
  open(floorId: string): void;
}

/** The viewer around a design. A design component injects it. */
export const LAYOUT_VIEW = new InjectionToken<LayoutView>('byh layout view');
