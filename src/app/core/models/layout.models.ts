import type { Layout, OutOfService } from '@byh/layout';

// The drawing format belongs to the layout library.
export type {
  Box,
  Landmark,
  LandmarkKind,
  Layout,
  LayoutFloor,
  LayoutSection,
  LayoutUnit,
  Stand,
  StandRing,
  UnitShape,
  UnitStatus,
  ViewType,
} from '@byh/layout';

export type TableFilter = 'section' | 'size' | 'number';

export interface ViewOptions {
  firstSlot: string;
  lastSlot: string;
  visitMinutes: number;
  minParty: number;
  maxParty: number;
  /** What guests can narrow the table plan by. */
  filters: TableFilter[];
}

export interface ViewVersion {
  number: number;
  layout: Layout;
  publishedAt: string;
  publishedBy: string;
}

export interface UnitClosure {
  id: string;
  /** `all` closes the whole property, and `targetId` is empty. */
  target: 'unit' | 'section' | 'all';
  targetId: string;
  label: string;
  from: string;
  to: string;
  /** The hours on each of those days. Null closes the whole day. */
  hours: { from: string; to: string } | null;
  reason: string;
}

export interface BookingView {
  propertyId: string;
  options: ViewOptions;
  draft: Layout;
  draftSavedAt: string;
  versions: ViewVersion[];
  closures: UnitClosure[];
  /** Broken or under repair, without an end date. It counts for every version at once. */
  outOfService?: OutOfService;
  /** Halls only: the full-day rate of each space in whole rupees, by unit ID. */
  dayRates: Record<string, number>;
}
