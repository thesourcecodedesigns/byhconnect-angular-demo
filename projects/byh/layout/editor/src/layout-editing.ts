import { InjectionToken, type Signal, type TemplateRef, type WritableSignal } from '@angular/core';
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
  ServiceTarget,
} from '@byh/layout';

import type { ItemForm, ItemActions, ItemKind } from './item-form';

/** What the editing tools of a design work on. */
export interface LayoutEditing {
  readonly categoryId: Signal<string>;
  readonly config: Signal<LayoutOverrides>;
  readonly category: Signal<LayoutCategory>;
  readonly layout: Signal<Layout>;
  /** The open floor, level or stand. */
  readonly floor: Signal<LayoutFloor>;
  readonly outOfService: Signal<OutOfService>;
  /** The item that is selected by itself. Null while several are. */
  readonly selectedId: Signal<string | null>;
  /** Several items of the open floor that are selected together. Empty when it is one or none. */
  readonly group: Signal<ReadonlySet<string>>;
  /** Every click adds an item to the selection or takes it away, without holding Shift. */
  readonly selectMany: WritableSignal<boolean>;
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
  /** Undoes what the message is about, when the undo steps do not cover it. */
  readonly undoMessage: Signal<(() => void) | null>;
  /** What the popover or the menu is open for. Null when both are closed, and always on a phone. */
  readonly openKind: Signal<ItemKind | null>;
  /** Where the menu is open, in the window. Null while the popover is open instead. */
  readonly menuAt: Signal<{ x: number; y: number } | null>;
  /** Goes up each time something is opened, also when it was open before. */
  readonly turn: Signal<number>;
  /** Why the last value in the popover was refused. */
  readonly refusal: Signal<string | null>;
  /** The ID of the element that shows it. */
  readonly refusalId: string;
  /** The templates the app put in place of the library's own. */
  readonly forms: Signal<readonly ItemForm<ItemKind>[]>;
  readonly actions: Signal<readonly ItemActions<ItemKind>[]>;

  /** Chooses an item without opening it. An open popover moves along, and closes on null. */
  select(id: string | null): void;
  /** Adds an item to the selection, or takes it away. */
  toggle(id: string): void;
  /** Selects several items. With `add`, what was selected before stays selected. */
  selectAll(ids: readonly string[], add?: boolean): void;
  /** Chooses an item and opens its popover, for example after adding it. */
  open(id: string): void;
  /** Opens the popover of a stand, which is a floor. */
  openStand(floorId: string): void;
  /** Opens the menu of an item or stand at a place in the window. A group that has the item stays selected. */
  openMenu(kind: 'item' | 'stand', id: string, at: { x: number; y: number }): void;
  close(): void;
  /** Takes something out of service, or puts it back. It counts at once and is not a step to undo. */
  disable(target: ServiceTarget): void;
  enable(target: ServiceTarget): void;
  openFloor(id: string): void;
  /** Changes the open floor, as one step to undo. */
  edit(change: (floor: LayoutFloor, layout: Layout) => void): void;
  /** Changes the whole layout, as one step to undo. */
  commit(change: (layout: Layout) => void): void;
  /** Removes the open floor. Asks first when something is on it. */
  removeFloor(title: string, action: string): void;
  /** Makes these items the way they were in `before`. */
  restoreService(before: OutOfService, target: ServiceTarget): void;
  /** Tells the partner what happened, or why something was not done. With `undo`, it has an Undo button. */
  say(message: string, undo?: () => void): void;
  /** Says why a value was refused, in the popover when it is open. */
  refuse(message: string): void;
}

/** The editor around the tools of a design. The tools inject it. */
export const LAYOUT_EDITING = new InjectionToken<LayoutEditing>('byh layout editing');
