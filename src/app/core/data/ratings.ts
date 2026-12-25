import type { Property, Review } from '../models';

/** The rating guests see. The stored totals still include hidden reviews, so those are taken out. */
export const shownRating = (
  p: Pick<Property, 'id' | 'rating' | 'reviewCount'>,
  reviews: Review[],
): { rating: number | null; count: number } => {
  const hidden = reviews.filter((r) => r.propertyId === p.id && r.hidden);
  const count = p.reviewCount - hidden.length;
  if (p.rating === null || count < 1) return { rating: null, count: 0 };
  const total = p.rating * p.reviewCount - hidden.reduce((sum, r) => sum + r.rating, 0);
  return { rating: Math.min(5, Math.max(1, total / count)), count };
};
