import type { CateringMenu, DiningSpace, Property, RoomType } from '../models';
import { EVENT_TYPES, ROOM_PLANS, img } from './reference.data';

type RoomDetails = Pick<RoomType, 'bedroom' | 'bathroom' | 'amenities'>;

const ROOMS: Record<string, RoomDetails> = {
  'marina-grand': {
    bedroom: ['Sea view', 'Balcony', 'Sitting area', 'Blackout curtains', 'Room safe'],
    bathroom: ['Private bathroom', 'Bathtub', 'Rain shower', 'Hairdryer', 'Toiletries'],
    amenities: ['TV', 'Mini bar', 'Room service'],
  },
  'marina-junior': {
    bedroom: ['Sea view', 'Sitting area', 'Wardrobe', 'Room safe'],
    bathroom: ['Private bathroom', 'Rain shower', 'Hairdryer', 'Toiletries'],
    amenities: ['TV', 'Mini bar', 'Room service'],
  },
  'marina-deluxe': {
    bedroom: ['Work desk', 'Wardrobe', 'Blackout curtains'],
    bathroom: ['Private bathroom', 'Rain shower', 'Hot water', 'Towels'],
    amenities: ['TV', 'Work desk'],
  },
  'court-garden': {
    bedroom: ['Garden view', 'Ceiling fan', 'Wardrobe'],
    bathroom: ['Private bathroom', 'Hot water', 'Towels'],
    amenities: ['Work desk'],
  },
  'court-attic': {
    bedroom: ['Ceiling fan', 'Extra pillows'],
    bathroom: ['Shared bathroom', 'Hot water'],
    amenities: [],
  },
  'court-family': {
    bedroom: ['Garden view', 'Sitting area', 'Wardrobe', 'Ceiling fan'],
    bathroom: ['Private bathroom', 'Hot water', 'Towels', 'Step-free shower'],
    amenities: ['TV'],
  },
  'highrange-valley': {
    bedroom: ['Balcony', 'Sitting area', 'Wardrobe'],
    bathroom: ['Private bathroom', 'Bathtub', 'Hot water'],
    amenities: ['TV'],
  },
};

const STARS: Record<string, number> = { marina: 5, kovalam: 4, highrange: 4, beypore: 3 };

/** Which room a sample photo shows. */
const PHOTO_ROOMS: Record<string, string> = {
  'room-grand-deluxe-hero': 'marina-grand',
  'gallery-suite-01': 'marina-grand',
  'gallery-suite-02': 'marina-junior',
  'gallery-suite-03': 'marina-deluxe',
  'strip-cabin-twin': 'court-attic',
  'hotel-room-twin-white': 'court-family',
};

const PLANS: Record<string, string> = {
  'marina-grand': ROOM_PLANS[0],
  'marina-deluxe': ROOM_PLANS[1],
};

const DISHES: Record<string, string> = {
  'Burrata and heirloom tomato': 'Creamy burrata, basil oil and grilled sourdough.',
  'Seared scallops': 'With cauliflower purée and brown butter. Contains shellfish.',
  Arancini: 'Crisp rice balls filled with mozzarella and peas.',
  'Hand-cut pappardelle': 'Slow-cooked lamb ragù and pecorino.',
  'Cacio e pepe': 'Fresh tonnarelli, pecorino and black pepper.',
  'Roast duck breast': 'With cherries, polenta and bitter greens.',
  Tiramisu: 'Made here each morning. Contains coffee and egg.',
  'Karimeen pollichathu': 'Pearl spot in a spiced masala, grilled in a banana leaf.',
  'Vegetable stew with appam': 'Coconut milk stew with two soft appams.',
};

/** Dishes that are off the menu for now. */
const OFF = ['Seared scallops'];

const STYLES: Record<string, string[]> = {
  amber: ['Fine dining', 'Bar and drinks'],
  brew: ['Café', 'Desserts'],
  spice: ['Casual dining'],
};

const DINING_SPACES: Record<string, DiningSpace[]> = {
  amber: [
    { id: 'amber-ds1', name: 'Main dining room', seats: 60 },
    { id: 'amber-ds2', name: 'Private room', seats: 14 },
    { id: 'amber-ds3', name: 'Rooftop terrace', seats: 36 },
  ],
};

const CATERING: Record<string, CateringMenu[]> = {
  'amber-hall': [
    {
      id: 'cat-sadya',
      name: 'Kerala sadya',
      pricePerPlate: 450,
      veg: true,
      description: 'Rice, sambar, avial, thoran, olan, pachadi, pappadam and two payasams.',
      minGuests: 50,
      on: true,
    },
    {
      id: 'cat-dinner',
      name: 'Reception buffet',
      pricePerPlate: 950,
      veg: false,
      description:
        'Two starters, chicken biryani, fish moilee, paneer, breads, salads and dessert.',
      minGuests: 80,
      on: true,
    },
    {
      id: 'cat-tea',
      name: 'Conference tea',
      pricePerPlate: 180,
      veg: true,
      description: 'Tea, coffee, two snacks and fruit.',
      minGuests: 20,
      on: false,
    },
  ],
};

/** Adds what guests see about rooms, dishes and spaces to the sample listings. */
export const withDetails = (p: Property): Property => {
  const rooms = new Set(p.roomTypes.map((r) => r.id));
  return {
    ...p,
    stars: STARS[p.id] ?? null,
    roomTypes: p.roomTypes.map((r) => ({ ...r, ...ROOMS[r.id] })),
    photos: [
      ...p.photos.map((photo) => {
        const name = Object.keys(PHOTO_ROOMS).find((n) => img(n) === photo.src);
        const roomTypeId = name && PHOTO_ROOMS[name];
        return roomTypeId && rooms.has(roomTypeId) ? { ...photo, roomTypeId } : photo;
      }),
      ...p.roomTypes
        .filter((r) => PLANS[r.id])
        .map((r) => ({
          id: `${r.id}-plan`,
          src: PLANS[r.id],
          category: 'Room plan' as const,
          roomTypeId: r.id,
        })),
    ],
    menu: p.menu.map((m) => ({
      ...m,
      description: DISHES[m.name] ?? '',
      on: !OFF.includes(m.name),
    })),
    styles: STYLES[p.id] ?? [],
    diningSpaces: structuredClone(DINING_SPACES[p.id] ?? []),
    catering: structuredClone(CATERING[p.id] ?? []),
    eventTypes: p.kind === 'hall' ? [...EVENT_TYPES] : [],
  };
};
