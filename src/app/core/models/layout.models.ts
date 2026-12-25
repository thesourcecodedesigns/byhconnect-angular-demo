export type ViewType = 'tablePlan' | 'spacePlan' | 'seatMap';

/** The published drawing format from the booking view builder plan. Positions are grid units. */
export interface Layout {
  schemaVersion: 1;
  viewType: ViewType;
  floors: LayoutFloor[];
}

export interface LayoutFloor {
  id: string;
  label: string;
  width: number;
  height: number;
  landmarks: Landmark[];
  sections: LayoutSection[];
  units: LayoutUnit[];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type LandmarkKind =
  'pool' | 'entrance' | 'bar' | 'stage' | 'kitchen' | 'window' | 'restroom' | 'lobby';

export interface Landmark extends Box {
  id: string;
  kind: LandmarkKind;
  label: string;
}

/** A group of tables or spaces, or the price tier of seats. */
export interface LayoutSection {
  id: string;
  label: string;
}

export type UnitShape = 'square' | 'round' | 'long' | 'space' | 'seat';

export interface LayoutUnit extends Box {
  unitId: string;
  label: string;
  sectionId: string;
  shape: UnitShape;
  /** Seats at a table, or the most guests a space holds. Always 1 for a seat. */
  seats: number;
  rotation: 0 | 90;
  /** Seat maps only: the row letter, such as C for seat C12. */
  row?: string;
}

export type UnitStatus = 'available' | 'selected' | 'booked' | 'closed';

export interface ViewOptions {
  firstSlot: string;
  lastSlot: string;
  visitMinutes: number;
  minParty: number;
  maxParty: number;
}

export interface ViewVersion {
  number: number;
  layout: Layout;
  publishedAt: string;
  publishedBy: string;
}

export interface UnitClosure {
  id: string;
  target: 'unit' | 'section';
  targetId: string;
  label: string;
  from: string;
  to: string;
  reason: string;
}

export interface BookingView {
  propertyId: string;
  options: ViewOptions;
  draft: Layout;
  draftSavedAt: string;
  versions: ViewVersion[];
  closures: UnitClosure[];
  /** Halls only: the full-day rate of each space in whole rupees, by unit ID. */
  dayRates: Record<string, number>;
}
