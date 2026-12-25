import type { ImportPart, ImportedListing, Policies, Property, StepId } from '../models';

export interface ImportedDetails extends Partial<Omit<Property, 'basic' | 'policies'>> {
  basic?: Pick<Property['basic'], 'description'>;
  policies?: Partial<Policies>;
}

const STEP_OF: Record<ImportPart, StepId> = {
  about: 'basic',
  location: 'location',
  rooms: 'units',
  prices: 'pricing',
  amenities: 'amenities',
  photos: 'photos',
  policies: 'policies',
};

/** Turns the parts the partner chose to keep into listing details. */
export const importedDetails = (
  listing: ImportedListing,
  parts: ReadonlySet<ImportPart>,
  at: string,
): ImportedDetails => {
  const pick = <T extends object>(part: ImportPart, value: T): Partial<T> =>
    parts.has(part) ? value : {};
  const withPrices = parts.has('prices');
  return {
    ...pick('about', { name: listing.name, basic: { description: listing.description } }),
    ...pick('location', { location: listing.location }),
    ...pick('rooms', {
      roomTypes: listing.roomTypes.map((r) => ({
        ...r,
        basePrice: withPrices ? r.basePrice : 0,
        breakfastIncluded: withPrices && r.breakfastIncluded,
      })),
    }),
    ...pick('amenities', { amenities: listing.amenities }),
    ...pick('photos', { photos: listing.photos }),
    ...pick('policies', { policies: listing.policies }),
    importedFrom: { siteName: listing.siteName, at, steps: [...parts].map((p) => STEP_OF[p]) },
  };
};
