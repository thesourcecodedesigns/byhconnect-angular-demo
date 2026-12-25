import { addDays } from '../dates';
import type {
  Banner,
  CategoryTile,
  Coupon,
  FeaturedListing,
  HomeTab,
  Homepage,
  QuickTag,
  RuleBy,
} from '../models';
import type { IconName } from '../../ui/icons';
import { img } from './reference.data';

/** Pictures that come with the app, for banners without an upload. */
export const BANNER_IMAGES: { src: string; name: string }[] = [
  { src: img('photo-courtyard'), name: 'Courtyard' },
  { src: img('room-grand-deluxe-hero'), name: 'Hotel room' },
  { src: img('strip-window-tub'), name: 'Bath with a view' },
  { src: img('restaurant-sky-grill-rooftop'), name: 'Rooftop restaurant' },
  { src: img('photo-dining-tables'), name: 'Dining room' },
  { src: img('hall-grand-heritage'), name: 'Grand hall' },
  { src: img('hall-lakeside-garden'), name: 'Lakeside garden' },
  { src: img('hall-rooftop-event'), name: 'Rooftop event' },
  { src: img('hall-screening-room'), name: 'Screening room' },
];

/** Tab, words, icon and what it finds. The last part is set when it opens another tab. */
const TILES: [HomeTab, string, IconName, RuleBy, string, HomeTab?][] = [
  ['stay', 'Near me', 'map-pin', 'near', ''],
  ['stay', 'Window view', 'image', 'amenity', 'Window View'],
  ['stay', 'Premium rooms', 'star', 'stars', '5'],
  ['stay', 'Homestays', 'house', 'type', 'Homestay'],
  ['stay', 'Meeting rooms', 'presentation', 'event', 'Conference', 'hall'],
  ['stay', 'Air conditioning', 'bed-double', 'amenity', 'AC'],
  ['stay', 'Wi-Fi', 'monitor', 'amenity', 'Free WiFi'],
  ['stay', 'Fine dining', 'utensils', 'style', 'Fine dining', 'restaurant'],
  ['restaurant', 'Near me', 'map-pin', 'near', ''],
  ['restaurant', 'Fine dining', 'utensils', 'style', 'Fine dining'],
  ['restaurant', 'Buffet', 'layout-grid', 'style', 'Buffet'],
  ['restaurant', 'Fast food', 'clock', 'style', 'Fast food'],
  ['restaurant', 'Café', 'coffee', 'style', 'Café'],
  ['restaurant', 'Desserts', 'star', 'style', 'Desserts'],
  ['restaurant', 'Bar and drinks', 'wine', 'style', 'Bar and drinks'],
  ['restaurant', 'Vegan', 'trees', 'style', 'Vegan'],
  ['hall', 'Event halls', 'landmark', 'type', 'Event hall'],
  ['hall', 'Birthdays', 'sparkles', 'event', 'Birthday'],
  ['hall', 'Conference', 'presentation', 'event', 'Conference'],
  ['hall', 'Corporate', 'building-2', 'event', 'Corporate'],
  ['hall', 'Wedding venue', 'users', 'event', 'Wedding'],
  ['hall', 'Valet parking', 'key-round', 'amenity', 'Valet parking'],
  ['hall', 'Stage and AV', 'megaphone', 'amenity', 'Stage and mics'],
  ['hall', 'Catering', 'utensils', 'amenity', 'Catering'],
];

/** Nothing in the sample data matches these yet, so guests would only see an empty page. */
const TILES_OFF = ['Buffet', 'Fast food', 'Vegan'];

const TAGS: [string, RuleBy, string][] = [
  ['Free cancellation', 'free-cancel', ''],
  ['Couple friendly', 'couple', ''],
  ['5-star', 'stars', '5'],
  ['Pet friendly', 'pets', ''],
  ['Top rated', 'rating', ''],
];

export const buildHomepage = (day: string): Homepage => {
  const banner = (id: string, patch: Pick<Banner, 'title' | 'text' | 'image'> & Partial<Banner>) =>
    ({ id, target: { to: 'none' }, from: day, to: '', paused: false, ...patch }) as Banner;
  const featured = (propertyId: string, from: number, to: number | null): FeaturedListing => ({
    id: `ft-${propertyId}`,
    propertyId,
    from: addDays(day, from),
    to: to === null ? '' : addDays(day, to),
  });
  return {
    tiles: TILES.map(([tab, label, icon, by, value, opens = tab], i): CategoryTile => ({
      id: `tile-${i + 1}`,
      tab,
      label,
      icon,
      opens,
      rule: { by, value },
      on: !TILES_OFF.includes(label),
    })),
    tags: TAGS.map(([label, by, value], i): QuickTag => ({
      id: `tag-${i + 1}`,
      label,
      rule: { by, value },
      on: true,
    })),
    areas: [
      { id: 'area-1', area: 'Marine Drive', city: 'Kochi', on: true },
      { id: 'area-2', area: 'Kowdiar', city: 'Trivandrum', on: true },
      { id: 'area-3', area: 'Kovalam', city: 'Trivandrum', on: true },
    ],
    banners: [
      banner('bn-welcome', {
        title: '15% off your stay',
        text: 'Use WELCOME15 when you pay in the app.',
        image: img('photo-courtyard'),
        target: { to: 'coupon', couponId: 'cp-welcome' },
        from: addDays(day, -14),
        to: addDays(day, 45),
      }),
      banner('bn-halls', {
        title: 'Plan your event',
        text: 'Halls and gardens for 20 to 500 guests.',
        image: img('hall-lakeside-garden'),
        target: { to: 'kind', kind: 'hall' },
        from: addDays(day, -30),
      }),
      banner('bn-dine', {
        title: 'Dinner with a view',
        text: 'Book a rooftop table for the weekend.',
        image: img('restaurant-sky-grill-rooftop'),
        target: { to: 'kind', kind: 'restaurant' },
        from: addDays(day, 7),
        to: addDays(day, 37),
      }),
      banner('bn-movies', {
        title: 'Now showing',
        text: 'Pick your seats before you leave home.',
        image: img('hall-screening-room'),
        target: { to: 'kind', kind: 'cinema' },
        from: addDays(day, -2),
      }),
    ],
    featured: [
      featured('marina', -10, 20),
      featured('kovalam', -10, null),
      featured('amber', -3, 27),
      featured('harbour', -20, null),
      featured('highrange', 5, 35),
    ],
  };
};

/** Sample codes. The uses and amounts are made up, not counted from the sample bookings. */
export const buildCoupons = (day: string): Coupon[] => {
  const coupon = (
    id: string,
    patch: Pick<Coupon, 'code' | 'title' | 'type' | 'value'> & Partial<Coupon>,
  ): Coupon => ({
    id,
    maxDiscount: null,
    minSpend: 0,
    kinds: [],
    from: day,
    to: '',
    totalUses: null,
    usesPerGuest: 1,
    onHomepage: false,
    paused: false,
    used: 0,
    given: 0,
    ...patch,
  });
  return [
    coupon('cp-welcome', {
      code: 'WELCOME15',
      title: 'Welcome to Book Your Hour',
      type: 'percent',
      value: 15,
      maxDiscount: 750,
      minSpend: 2000,
      kinds: ['stay'],
      from: addDays(day, -14),
      to: addDays(day, 45),
      onHomepage: true,
      used: 38,
      given: 24_150,
    }),
    coupon('cp-event', {
      code: 'CELEBRATE2000',
      title: 'Big days cost less',
      type: 'amount',
      value: 2000,
      minSpend: 20_000,
      kinds: ['hall'],
      from: addDays(day, -5),
      to: addDays(day, 60),
      totalUses: 50,
      onHomepage: true,
      used: 4,
      given: 8000,
    }),
    coupon('cp-sorry', {
      code: 'SORRY500',
      title: 'From our support team',
      type: 'amount',
      value: 500,
      from: addDays(day, -120),
      used: 11,
      given: 5500,
    }),
    coupon('cp-monsoon', {
      code: 'MONSOON10',
      title: 'Monsoon weekends',
      type: 'percent',
      value: 10,
      maxDiscount: 500,
      from: addDays(day, -190),
      to: addDays(day, -100),
      totalUses: 200,
      onHomepage: true,
      used: 173,
      given: 61_300,
    }),
  ];
};
