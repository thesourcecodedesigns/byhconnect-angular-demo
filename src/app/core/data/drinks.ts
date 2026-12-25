import type { Booking, Drink, OrderedDrink } from '../models';

/** The most of one drink in one order. */
export const MAX_DRINKS = 10;

export const orderedDrink = (d: Drink, quantity: number): OrderedDrink => ({
  drinkId: d.id,
  name: d.name,
  price: d.price,
  alcoholic: d.alcoholic,
  quantity,
  collected: 0,
});

export const drinksTotal = (drinks: OrderedDrink[]): number =>
  drinks.reduce((sum, d) => sum + d.price * d.quantity, 0);

/** Drinks still waiting at the counter. */
export const drinksLeft = (drinks: OrderedDrink[]): number =>
  drinks.reduce((sum, d) => sum + d.quantity - d.collected, 0);

/** Turns what a guest picked into order lines, or says why it cannot be ordered. */
export const pickDrinks = (
  menu: Drink[],
  wanted: Record<string, number>,
): { drinks: OrderedDrink[] } | { problem: string } => {
  const drinks: OrderedDrink[] = [];
  for (const [id, quantity] of Object.entries(wanted)) {
    if (!quantity) continue;
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_DRINKS)
      return { problem: $localize`Order up to ${MAX_DRINKS}:MAX_DRINKS: of each drink.` };
    const drink = menu.find((d) => d.id === id);
    if (!drink?.on) return { problem: $localize`One of these drinks is no longer on the menu.` };
    drinks.push(orderedDrink(drink, quantity));
  }
  return { drinks };
};

/** Why drinks cannot be handed over now, or null when they can. */
export const handOverProblem = (b: Pick<Booking, 'status'>): string | null =>
  b.status === 'checked-in'
    ? null
    : b.status === 'confirmed'
      ? $localize`Check the group in first. Drinks are handed over after entry.`
      : b.status === 'completed'
        ? $localize`This group has checked out.`
        : $localize`This ticket is not valid.`;

/** What the bar has to prepare for one show, and how much of it is gone. */
export const drinksOfShow = (
  showId: string,
  bookings: Booking[],
): { name: string; alcoholic: boolean; ordered: number; collected: number }[] => {
  const out = new Map<
    string,
    { name: string; alcoholic: boolean; ordered: number; collected: number }
  >();
  for (const b of bookings) {
    if (b.showId !== showId || !['confirmed', 'checked-in', 'completed'].includes(b.status))
      continue;
    for (const d of b.drinks) {
      const line = out.get(d.drinkId) ?? {
        name: d.name,
        alcoholic: d.alcoholic,
        ordered: 0,
        collected: 0,
      };
      line.ordered += d.quantity;
      line.collected += d.collected;
      out.set(d.drinkId, line);
    }
  }
  return [...out.values()].sort((a, b) => b.ordered - a.ordered);
};
