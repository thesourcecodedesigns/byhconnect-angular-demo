/** The published drawing format from the booking view builder plan. Positions are grid units. */
export interface Layout {
  schemaVersion: 1;
  viewType: 'tablePlan';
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
  'pool' | 'entrance' | 'bar' | 'stage' | 'kitchen' | 'window' | 'restroom';

export interface Landmark extends Box {
  id: string;
  kind: LandmarkKind;
  label: string;
}

export interface LayoutSection {
  id: string;
  label: string;
}

export type UnitShape = 'square' | 'round' | 'long';

export interface LayoutUnit extends Box {
  unitId: string;
  label: string;
  sectionId: string;
  shape: UnitShape;
  seats: number;
  rotation: 0 | 90;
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
}
