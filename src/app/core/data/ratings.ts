import type { Property, Review } from '../models';

/** The name other people see. Guests post with a partly hidden name unless they choose not to. */
export const reviewerName = (r: Pick<Review, 'guestName' | 'hideName'>): string => {
  const [first, ...rest] = r.guestName.split(' ');
  const last = rest.at(-1);
  return r.hideName && last ? `${first} ${last[0]}.` : r.guestName;
};

/** The average of each point guests rated, in the order it first comes up. */
export const aspectAverages = (
  reviews: Review[],
): { name: string; average: number; count: number }[] => {
  const sums = new Map<string, { sum: number; count: number }>();
  for (const { name, stars } of reviews.filter((r) => !r.hidden).flatMap((r) => r.aspects)) {
    const { sum, count } = sums.get(name) ?? { sum: 0, count: 0 };
    sums.set(name, { sum: sum + stars, count: count + 1 });
  }
  return [...sums].map(([name, { sum, count }]) => ({ name, average: sum / count, count }));
};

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
