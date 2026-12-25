import { Directive, TemplateRef, inject, input } from '@angular/core';
import type {
  Aisles,
  Box,
  Landmark,
  LayoutFloor,
  LayoutUnit,
  SeatRow,
  StandRing,
} from '@byh/layout';

import type { ItemAction } from './context-menu';

/** What a popover shows for a seat: the row it is in, because a seat has no values of its own. */
export interface SeatItem extends SeatRow {
  /** The seat that was chosen. */
  seat: LayoutUnit;
}

type Size = Pick<Box, 'w' | 'h'>;

/** What can be opened on a drawing, and what `edit` can change about it. */
export interface ItemKinds {
  table: {
    item: LayoutUnit;
    patch: Partial<Pick<LayoutUnit, 'label' | 'seats' | 'sectionId' | 'shape'>>;
  };
  space: {
    item: LayoutUnit;
    patch: Partial<Pick<LayoutUnit, 'label' | 'seats' | 'sectionId'> & Size>;
  };
  seat: {
    item: SeatItem;
    patch: { row?: string; size?: number; aisles?: Aisles; tierId?: string };
  };
  landmark: { item: Landmark; patch: Partial<Pick<Landmark, 'label'> & Size> };
  /** `tierId` changes every row of the stand. */
  stand: {
    item: LayoutFloor;
    patch: { label?: string; gate?: string; ring?: StandRing; tierId?: string };
  };
}

export type ItemKind = keyof ItemKinds;

/** What a template in the popover works with. */
export interface ItemFormContext<K extends ItemKind = ItemKind> {
  $implicit: ItemKinds[K]['item'];
  /** Changes the item, as one step to undo. */
  edit: (patch: ItemKinds[K]['patch']) => void;
  close: () => void;
}

/** What the tools of a design say about the item that is open. */
export interface OpenItem<K extends ItemKind = ItemKind> {
  title: string;
  /** The title in the middle of a sentence, such as "table 5". The same as the title when it is left out. */
  name?: string;
  item: ItemKinds[K]['item'];
  /** What the right-click menu offers after changing and disabling it. */
  menu?: readonly ItemAction[];
  // A method, so that the item of one kind fits where any kind is expected.
  edit(patch: ItemKinds[K]['patch']): void;
}

/** Replaces the fields in the popover for one kind of item: `<ng-template byhItemForm="table" let-table>`. */
@Directive({ selector: 'ng-template[byhItemForm]' })
export class ItemForm<K extends ItemKind> {
  readonly kind = input.required<K>({ alias: 'byhItemForm' });
  readonly template = inject<TemplateRef<ItemFormContext<K>>>(TemplateRef);

  static ngTemplateContextGuard<K extends ItemKind>(
    _form: ItemForm<K>,
    _context: unknown,
  ): _context is ItemFormContext<K> {
    return true;
  }
}

/** Replaces the buttons below the fields for one kind of item. */
@Directive({ selector: 'ng-template[byhItemActions]' })
export class ItemActions<K extends ItemKind> {
  readonly kind = input.required<K>({ alias: 'byhItemActions' });
  readonly template = inject<TemplateRef<ItemFormContext<K>>>(TemplateRef);

  static ngTemplateContextGuard<K extends ItemKind>(
    _actions: ItemActions<K>,
    _context: unknown,
  ): _context is ItemFormContext<K> {
    return true;
  }
}
