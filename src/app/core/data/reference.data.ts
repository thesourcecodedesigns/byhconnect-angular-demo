import type {
  SeatedKind,
  Sport,
  EventType,
  Photo,
  PhotoCategory,
  PropertyKind,
  PropertyType,
  Role,
} from '../models';
import type { IconName } from '../../ui/icons';

/** Places that sell numbered seats and nothing else. */
export const isSeated = (kind: PropertyKind | undefined): kind is SeatedKind =>
  kind === 'cinema' || kind === 'seminar' || kind === 'stadium';

/** What is played at a stadium, with the formats of each sport. */
export const SPORTS: Record<Sport, string[]> = {
  Cricket: ['T20', 'One-day', 'T10', 'Test or multi-day'],
  Football: ['League match', 'Knockout', 'Friendly'],
  Hockey: ['League match', 'Knockout', 'Friendly'],
  Kabaddi: ['League match', 'Knockout', 'Friendly'],
};

export const EVENT_TYPES: EventType[] = [
  'Wedding',
  'Reception',
  'Birthday',
  'Conference',
  'Corporate',
  'Other',
];

/** Kinds of restaurant, as the guest app groups them. */
export const RESTAURANT_STYLES: string[] = [
  'Fine dining',
  'Casual dining',
  'Buffet',
  'Fast food',
  'Café',
  'Desserts',
  'Bar and drinks',
  'Vegan',
];

export const BEDROOM_FEATURES: string[] = [
  'Sea view',
  'Garden view',
  'Balcony',
  'Sitting area',
  'Work desk',
  'Wardrobe',
  'Blackout curtains',
  'Room safe',
  'Extra pillows',
  'Ceiling fan',
];

export const BATHROOM_FEATURES: string[] = [
  'Private bathroom',
  'Shared bathroom',
  'Bathtub',
  'Rain shower',
  'Hot water',
  'Hairdryer',
  'Toiletries',
  'Towels',
  'Step-free shower',
];

/** The tabs of the photo gallery in the guest app. New photos start in the first group. */
export const PHOTO_GROUPS: Record<PropertyKind, PhotoCategory[]> = {
  stay: ['Rooms', 'Bathroom', 'Exterior', 'Dining', 'Food', 'Common areas', 'Room plan'],
  restaurant: ['Interiors', 'Food', 'Outdoor'],
  hall: ['Halls', 'Meeting rooms', 'Events', 'Outdoor', 'Food'],
  cinema: ['Screens', 'Foyer', 'Food', 'Exterior'],
  seminar: ['Seminar rooms', 'Events', 'Foyer', 'Exterior'],
  stadium: ['Ground', 'Stands', 'Events', 'Food', 'Exterior'],
};

/** A drawing of a room. It is shown with the room, not in the gallery. */
export const isPlan = (p: Photo): boolean => p.category === 'Room plan';

/** What a seated venue calls the rooms its seats are in. */
export const ROOM_WORDS: Record<SeatedKind, { one: string; many: string }> = {
  cinema: { one: $localize`screen`, many: $localize`screens` },
  seminar: { one: $localize`room`, many: $localize`rooms` },
  stadium: { one: $localize`ground`, many: $localize`grounds` },
};

export const img = (name: string): string => `/images/${name}.webp`;

export interface TypeOption {
  type: PropertyType;
  kind: PropertyKind;
  icon: IconName;
  hint: string;
}

/** The types on offer until the super admin changes them in the app settings. */
export const TYPE_OPTIONS: TypeOption[] = [
  { type: 'Hotel', kind: 'stay', icon: 'hotel', hint: $localize`Rooms sold by category` },
  { type: 'Homestay', kind: 'stay', icon: 'house', hint: $localize`Guests stay in your home` },
  { type: 'Villa', kind: 'stay', icon: 'trees', hint: $localize`A private house` },
  { type: 'Apartment', kind: 'stay', icon: 'building-2', hint: $localize`A flat with a kitchen` },
  {
    type: 'Resort',
    kind: 'stay',
    icon: 'palmtree',
    hint: $localize`Rooms with leisure facilities`,
  },
  {
    type: 'Guest house',
    kind: 'stay',
    icon: 'door-open',
    hint: $localize`A small place with a few rooms`,
  },
  {
    type: 'Bed and breakfast',
    kind: 'stay',
    icon: 'bed-double',
    hint: $localize`Rooms with breakfast`,
  },
  { type: 'Farm stay', kind: 'stay', icon: 'tent-tree', hint: $localize`Rooms on a working farm` },
  { type: 'Cottage', kind: 'stay', icon: 'key-round', hint: $localize`A small independent house` },
  {
    type: 'Houseboat',
    kind: 'stay',
    icon: 'sailboat',
    hint: $localize`Overnight stays on the water`,
  },
  {
    type: 'Heritage home',
    kind: 'stay',
    icon: 'castle',
    hint: $localize`An older home with history`,
  },
  {
    type: 'Restaurant',
    kind: 'restaurant',
    icon: 'utensils',
    hint: $localize`Table bookings by time slot`,
  },
  {
    type: 'Café',
    kind: 'restaurant',
    icon: 'coffee',
    hint: $localize`Coffee, snacks and light meals`,
  },
  { type: 'Bar', kind: 'restaurant', icon: 'wine', hint: $localize`Drinks with table booking` },
  {
    type: 'Event hall',
    kind: 'hall',
    icon: 'landmark',
    hint: $localize`Weddings, parties and ticketed shows`,
  },
  {
    type: 'Meeting venue',
    kind: 'hall',
    icon: 'presentation',
    hint: $localize`Meetings and conferences`,
  },
  {
    type: 'Movie theatre',
    kind: 'cinema',
    icon: 'clapperboard',
    hint: $localize`Screens, showtimes and seat booking`,
  },
  {
    type: 'Seminar hall',
    kind: 'seminar',
    icon: 'graduation-cap',
    hint: $localize`Seminars and talks with numbered seats`,
  },
  {
    type: 'Stadium',
    kind: 'stadium',
    icon: 'trophy',
    hint: $localize`Cricket and other matches, with seats by stand`,
  },
];

/** On offer until the super admin changes them. The first nine match the guest app's amenity filter. */
export const AMENITIES: Record<PropertyKind, { group: string; items: string[] }[]> = {
  stay: [
    {
      group: 'Shown in guest filters',
      items: [
        'Pool',
        'Free WiFi',
        'Parking',
        'Breakfast included',
        'AC',
        'Gym',
        'Spa',
        'Pet friendly',
        'Window View',
      ],
    },
    {
      group: 'In the room',
      items: ['TV', 'Mini bar', 'Work desk', 'Balcony', 'Geyser', 'Room service'],
    },
    {
      group: 'At the property',
      items: ['Lift', 'Power backup', 'Garden', 'Kitchen', 'Wheelchair access'],
    },
  ],
  restaurant: [
    {
      group: 'Shown in guest filters',
      items: ['AC', 'Parking', 'Free WiFi', 'Window View', 'Pet friendly'],
    },
    {
      group: 'At the restaurant',
      items: [
        'Outdoor seating',
        'Rooftop',
        'Live music',
        'Valet parking',
        'High chairs',
        'Wheelchair access',
      ],
    },
  ],
  hall: [
    {
      group: 'Shown in guest filters',
      items: ['AC', 'Parking', 'Free WiFi', 'Window View'],
    },
    {
      group: 'At the venue',
      items: [
        'Stage and mics',
        'Sound system',
        'Projector',
        'Catering',
        'Outside catering allowed',
        'Green room',
        'Valet parking',
        'Power backup',
        'Wheelchair access',
      ],
    },
  ],
  cinema: [
    {
      group: 'Shown in guest filters',
      items: ['AC', 'Parking', '3D', 'Dolby sound', 'Recliner seats'],
    },
    {
      group: 'At the theatre',
      items: [
        'Food court',
        'Food to your seat',
        'M-ticket',
        'Ticket cancellation',
        'Lift',
        'Wheelchair access',
      ],
    },
  ],
  seminar: [
    {
      group: 'Shown in guest filters',
      items: ['AC', 'Parking', 'Free WiFi', 'Projector'],
    },
    {
      group: 'At the venue',
      items: [
        'Stage and mics',
        'Sound system',
        'Writing tablets',
        'Power at seats',
        'Live streaming',
        'Tea and coffee',
        'Lift',
        'Wheelchair access',
      ],
    },
  ],
  stadium: [
    {
      group: 'Shown in guest filters',
      items: ['Parking', 'Covered seats', 'Floodlights', 'Food stalls'],
    },
    {
      group: 'At the stadium',
      items: [
        'Big screen',
        'Drinking water',
        'First aid',
        'Family stand',
        'Hospitality boxes',
        'Metro nearby',
        'M-ticket',
        'Lift',
        'Wheelchair access',
      ],
    },
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: $localize`Owner`,
  manager: $localize`Manager`,
  'front-desk': $localize`Front desk`,
};

const STAY_LIBRARY: string[] = [
  'room-grand-deluxe-hero',
  'hotel-room-yellow-bed',
  'room-junior-suite',
  'hotel-room-twin-white',
  'strip-cabin-twin',
  'strip-window-tub',
  'feature-bathroom',
  'feature-living-area',
  'photo-lounge-view',
  'strip-breakfast-bed',
  'photo-courtyard',
  'strip-tufted-bed',
].map(img);

/** Drawings for the demo, offered with the sample photos of a stay. */
export const ROOM_PLANS: string[] = ['room-plan-suite', 'room-plan-standard'].map(
  (name) => `/images/plans/${name}.svg`,
);

const RESTAURANT_LIBRARY: string[] = [
  'photo-dining-tables',
  'photo-atrium-dining',
  'photo-bar-lounge',
  'amber-terrace',
  'amber-rooftop-lounge',
  'amber-plated-duck',
  'photo-plated-dish',
  'amber-chef-plating',
  'strip-dine-2',
  'strip-dine-3',
  'amber-dining-room',
  'restaurant-sky-grill-rooftop',
].map(img);

const HALL_LIBRARY: string[] = [
  'hall-amber-ballroom',
  'hall-banquet-screen',
  'hall-rooftop-event',
  'hall-screening-room',
  'hall-grand-heritage',
  'hall-lakeside-garden',
  'hall-boardroom-view',
  'hall-video-boardroom',
].map(img);

const CINEMA_LIBRARY: string[] = [
  'hall-screening-room',
  'photo-bar-lounge',
  'photo-atrium-dining',
  'photo-lounge-view',
  'hall-banquet-screen',
  'amber-rooftop-lounge',
].map(img);

const SEMINAR_LIBRARY: string[] = [
  'hall-banquet-screen',
  'hall-video-boardroom',
  'hall-boardroom-view',
  'hall-screening-room',
  'photo-atrium-dining',
  'photo-courtyard',
].map(img);

/** Drawings made for the demo. */
export const stadiumArt = (name: string): string => `/images/stadium/${name}.svg`;
const STADIUM_LIBRARY: string[] = ['night-match', 'day-ground', 'stands', 'pitch'].map(stadiumArt);

export const poster = (name: string): string => `/images/posters/${name}.svg`;
/** Artwork made for the demo. The movies are invented. */
export const POSTERS: string[] = [
  'kadal-kaatu',
  'last-ferry',
  'orbit-nine',
  'tiny-tuskers',
  'now-showing',
].map(poster);

export const PHOTO_LIBRARY: Record<PropertyKind, string[]> = {
  stay: [...STAY_LIBRARY, ...ROOM_PLANS],
  restaurant: RESTAURANT_LIBRARY,
  hall: HALL_LIBRARY,
  cinema: CINEMA_LIBRARY,
  seminar: SEMINAR_LIBRARY,
  stadium: STADIUM_LIBRARY,
};

export const PHONE = /^\+?[\d\s-]{10,16}$/;
