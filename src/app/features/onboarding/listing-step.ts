import type { Property } from '../../core/models';

/** What the listing page needs from each of the eight steps. */
export abstract class ListingStep {
  /** The fields to save, or null when something typed is not valid. Partners may leave fields empty in a draft. */
  abstract collect(): Partial<Property> | null;
}
