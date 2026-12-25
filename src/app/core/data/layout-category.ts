import type { PropertyKind, ViewType } from '../models';
import { isSeated } from './reference.data';

/** The layout library's category for a seat map. A hall draws seats for its events. */
export const seatCategory = (kind: PropertyKind | undefined): string =>
  isSeated(kind) ? kind : 'hall-events';

/** The layout library's category for the tables of a restaurant or the spaces of a hall. */
export const planCategory = (viewType: ViewType): string =>
  viewType === 'spacePlan' ? 'hall-spaces' : 'restaurant';
