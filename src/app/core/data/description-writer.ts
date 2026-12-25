import type { DescriptionStyle, Property } from '../models';

export const DESCRIPTION_LIMIT = 600;

export const DESCRIPTION_STYLES: { id: DescriptionStyle; name: string }[] = [
  { id: 'friendly', name: $localize`Friendly` },
  { id: 'polished', name: $localize`Polished` },
  { id: 'short', name: $localize`Short` },
];

/** How an amenity reads inside a sentence. Anything not listed is used in lower case. */
const AMENITY_WORDS: Record<string, string> = {
  AC: 'air conditioning',
  'Free WiFi': 'free WiFi',
  Pool: 'a pool',
  Gym: 'a gym',
  Spa: 'a spa',
  TV: 'a TV',
  'Mini bar': 'a mini bar',
  'Work desk': 'a work desk',
  Balcony: 'a balcony',
  Geyser: 'hot water',
  Lift: 'a lift',
  Garden: 'a garden',
  Kitchen: 'a kitchen',
  'Breakfast included': 'breakfast',
  'Window View': 'window views',
  Rooftop: 'a rooftop',
};

const list = (items: string[], last = 'and'): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${last} ${items.at(-1)}`;

const withArticle = (words: string): string => `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;

const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

const place = (p: Property): string =>
  [p.location.locality, p.location.city]
    .map((x) => x.trim())
    .filter((x, i, all) => x && all.indexOf(x) === i)
    .join(', ');

const whatItIs = (p: Property): string => {
  const type = p.type.toLowerCase();
  const cuisine = p.policies.cuisines.split(',')[0].trim();
  const useCuisine = p.kind === 'restaurant' && cuisine && cuisine.toLowerCase() !== type;
  return useCuisine ? `${cuisine} ${type}` : type;
};

/** One sentence on what guests book: rooms, dishes, spaces or seats. */
const offer = (p: Property): string => {
  if (p.kind === 'restaurant') {
    const menu = p.menu.filter((m) => m.on);
    const firstOfEach = menu.filter(
      (m, i, all) => all.findIndex((x) => x.section === m.section) === i,
    );
    const dishes = firstOfEach.slice(0, 3).map((m) => m.name);
    return dishes.length ? `The menu includes ${list(dishes)}.` : '';
  }
  if (p.kind === 'hall') return 'Each space is booked on its own.';
  if (p.kind === 'cinema') return 'You choose your own seats for every show.';
  if (p.kind === 'seminar') return 'Every seat is numbered, and you choose your own.';
  if (p.kind === 'stadium') return 'You choose your stand and your own seats for every match.';
  const rooms = p.roomTypes;
  if (!rooms.length) return '';
  if (p.listingChoice === 'entire') {
    const beds = rooms[0].beds.trim();
    const sleeps = count(rooms[0].maxGuests, 'guest');
    return `You have the whole place to yourselves, with room for ${sleeps}${beds ? ` (${beds})` : ''}.`;
  }
  const units = count(
    rooms.reduce((sum, r) => sum + r.units, 0),
    'room',
  );
  return rooms.length > 3
    ? `Choose from ${units} across ${rooms.length} room types.`
    : `Choose from ${units}: ${list(rooms.map((r) => r.name))}.`;
};

const comforts = (p: Property, max: number): string => {
  const items = p.amenities
    .filter((a) => a !== 'Pet friendly')
    .slice(0, max)
    .map((a) => AMENITY_WORDS[a] ?? a.toLowerCase());
  return items.length ? `Guests have ${list(items)}.` : '';
};

/** How the friendly draft greets and signs off for each kind of property. */
const FRIENDLY: Record<Property['kind'], { invite: string; bye: string }> = {
  stay: { invite: 'Come and stay', bye: 'We look forward to hosting you.' },
  restaurant: { invite: 'Come and eat', bye: 'We look forward to serving you.' },
  hall: { invite: 'Hold your event', bye: 'We look forward to hosting your event.' },
  cinema: { invite: 'Come and watch', bye: 'See you at the movies.' },
  seminar: { invite: 'Come and learn', bye: 'We look forward to seeing you there.' },
  stadium: { invite: 'Come and cheer', bye: 'See you at the match.' },
};

/**
 * Stands in for the AI service. It builds sample text only from what the partner has
 * entered, so a draft never claims something the listing does not say.
 * A new `variant` gives a different wording.
 */
export const writeDescription = (p: Property, style: DescriptionStyle, variant: number): string => {
  const name = p.name.trim();
  const what = whatItIs(p);
  const where = place(p) ? ` in ${place(p)}` : '';
  const odd = variant % 2 === 1;
  const stay = p.kind === 'stay';

  // "The Marina Hotel" already says it is a hotel.
  const nameSaysIt = !!where && name.toLowerCase().includes(what.toLowerCase());
  const about = nameSaysIt ? where.trim() : `${withArticle(what)}${where}`;
  const plain = `${name || 'This'} is ${about}.`;
  const greeting = name ? `${name}${nameSaysIt ? where : `, ${about}`}` : `our ${what}${where}`;
  const built = p.basic.yearBuilt ? `It was built in ${p.basic.yearBuilt}.` : '';
  const host = stay && p.basic.hostLivesHere ? 'Your host lives here and can help.' : '';
  const pets = p.amenities.includes('Pet friendly') ? 'Pets are welcome.' : '';
  const dress = !stay && p.policies.dressCode ? `Dress code: ${p.policies.dressCode}.` : '';

  let sentences: string[];
  if (style === 'short') {
    sentences = odd ? [plain, comforts(p, 3)] : [plain, offer(p)];
  } else if (style === 'polished') {
    const middle = [offer(p), comforts(p, 5)];
    sentences = [plain, built, ...(odd ? middle.reverse() : middle), host, pets, dress];
  } else {
    const hello = odd ? `${FRIENDLY[p.kind].invite} at` : 'Welcome to';
    sentences = [
      `${hello} ${greeting}.`,
      host,
      offer(p),
      comforts(p, 4),
      pets,
      FRIENDLY[p.kind].bye,
    ];
  }

  // Leaves out whole sentences from the end rather than cutting one in half.
  const kept = sentences.filter(Boolean);
  while (kept.length > 1 && kept.join(' ').length > DESCRIPTION_LIMIT) kept.pop();
  return kept.join(' ').slice(0, DESCRIPTION_LIMIT);
};

/** Details that would make a fuller draft, in words that follow "Add". */
export const missingForDescription = (p: Property): string[] =>
  [
    !p.name.trim() && $localize`the name`,
    !place(p) && $localize`the address`,
    p.kind === 'stay' && !p.roomTypes.length && $localize`your rooms`,
    p.kind === 'restaurant' && !p.menu.length && $localize`your menu`,
    !p.amenities.length && $localize`amenities`,
  ].filter((x) => x !== false);
