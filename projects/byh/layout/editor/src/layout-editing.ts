import { InjectionToken, type Signal, type TemplateRef } from '@angular/core';
import type {
  Landmark,
  Layout,
  LayoutCategory,
  LayoutFloor,
  LayoutHistory,
  LayoutOverrides,
  LayoutProblem,
  LayoutUnit,
  OutOfService,
} from '@byh/layout';

/** What the editing tools of a design work on. */
export interface LayoutEditing {
  readonly categoryId: Signal<string>;
  readonly config: Signal<LayoutOverrides>;
  readonly category: Signal<LayoutCategory>;
  readonly layout: Signal<Layout>;
  /** The open floor, level or stand. */
  readonly floor: Signal<LayoutFloor>;
  readonly outOfService: Signal<OutOfService>;
  readonly selectedId: Signal<string | null>;
  readonly unit: Signal<LayoutUnit | null>;
  readonly landmark: Signal<Landmark | null>;
  readonly problems: Signal<LayoutProblem[]>;
  /** The units and landmarks with a problem. */
  readonly problemIds: Signal<ReadonlySet<string>>;
  /** Dragging needs room, so a phone gets a list instead of the drawing. */
  readonly phone: Signal<boolean>;
  readonly history: LayoutHistory;
  /** What the app put inside `<byh-layout-editor>`. */
  readonly status: Signal<TemplateRef<unknown>>;
  readonly extra: Signal<TemplateRef<unknown>>;
  readonly message: Signal<string | null>;

  select(id: string | null): void;
  openFloor(id: string): void;
  /** Changes the open floor, as one step to undo. */
  edit(change: (floor: LayoutFloor, layout: Layout) => void): void;
  /** Changes the whole layout, as one step to undo. */
  commit(change: (layout: Layout) => void): void;
  /** Removes the open floor. Asks first when something is on it. */
  removeFloor(title: string, action: string): void;
  /** Tells the partner why something was not done. */
  say(message: string): void;
}

/** The editor around the tools of a design. The tools inject it. */
export const LAYOUT_EDITING = new InjectionToken<LayoutEditing>('byh layout editing');
