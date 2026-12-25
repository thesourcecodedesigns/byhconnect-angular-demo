import { InjectionToken, type Signal } from '@angular/core';
import type { Layout, LayoutCategory, LayoutFloor, OutOfService, UnitStatus } from '@byh/layout';

/** How far an item moved, in grid units. For seats, the ID is `row:` and the row letter. */
export interface ItemMove {
  id: string;
  dx: number;
  dy: number;
}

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
  readonly problemIds: Signal<ReadonlySet<string>>;
  readonly editable: Signal<boolean>;
  readonly pickAny: Signal<boolean>;
  readonly backdrop: Signal<string | null>;
  choose(id: string | null): void;
  move(move: ItemMove): void;
  open(floorId: string): void;
}

/** The viewer around a design. A design component injects it. */
export const LAYOUT_VIEW = new InjectionToken<LayoutView>('byh layout view');
