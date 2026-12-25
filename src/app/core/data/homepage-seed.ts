import { addDays } from '../dates';
import type { Banner, Coupon, FeaturedListing, Homepage } from '../models';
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
