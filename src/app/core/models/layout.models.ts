export type ViewType = 'tablePlan' | 'spacePlan' | 'seatMap';

/** The published drawing format from the booking view builder plan. Positions are grid units. */
export interface Layout {
  schemaVersion: 1;
  viewType: ViewType;
  floors: LayoutFloor[];
}

export type StandRing = 'lower' | 'upper';

/** Where a stand of a stadium is. Stands go clockwise around the pitch in the order they are listed. */
export interface Stand {
  ring: StandRing;
  /** The entrance gate, such as 3. Empty when the stadium has only one. */
  gate: string;
}

export interface LayoutFloor {
  id: string;
  label: string;
  width: number;
  height: number;
  landmarks: Landmark[];
  sections: LayoutSection[];
  units: LayoutUnit[];
  /** Stadiums only: each floor is one stand, and its rows are named from A again. */
  stand?: Stand;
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
  /** Halls only: the full-day rate of each space in whole rupees, by unit ID. */
  dayRates: Record<string, number>;
}
