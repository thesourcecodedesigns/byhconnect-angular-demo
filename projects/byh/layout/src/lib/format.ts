export type ViewType = 'tablePlan' | 'spacePlan' | 'seatMap';

/** A saved drawing. Positions are grid units, and prices and bookings are never part of it. */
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

/** How the rows of seats run. `angled` turns the blocks at the sides to the stage. */
export type RowShape = 'straight' | 'gentle' | 'strong' | 'angled';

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
  /** Seat maps only. Straight when it is left out. Positions are always the ones of straight rows. */
  rowShape?: RowShape;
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
