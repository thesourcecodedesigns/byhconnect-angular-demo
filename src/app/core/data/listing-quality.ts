import { today } from '../dates';
import type { Property, StepId } from '../models';
import { ROOM_WORDS, isPlan, isSeated } from './reference.data';

export interface StepInfo {
  id: StepId;
  title: string;
  restaurantTitle?: string;
  hallTitle?: string;
  cinemaTitle?: string;
  seminarTitle?: string;
  stadiumTitle?: string;
}

export const STEPS: StepInfo[] = [
  { id: 'basic', title: $localize`Basic info` },
  { id: 'location', title: $localize`Location` },
  {
    id: 'units',
    title: $localize`Rooms`,
    restaurantTitle: $localize`Tables`,
    hallTitle: $localize`Spaces`,
    cinemaTitle: $localize`Screens and seats`,
    seminarTitle: $localize`Rooms and seats`,
    stadiumTitle: $localize`Stands and seats`,
  },
  {
    id: 'amenities',
    title: $localize`Amenities`,
    restaurantTitle: $localize`Style and amenities`,
    hallTitle: $localize`Events and amenities`,
  },
  { id: 'photos', title: $localize`Photos` },
  { id: 'policies', title: $localize`Rules and policies` },
  {
    id: 'pricing',
    title: $localize`Prices and availability`,
    restaurantTitle: $localize`Menu and booking options`,
    hallTitle: $localize`Space rates and catering`,
    cinemaTitle: $localize`Ticket prices`,
    seminarTitle: $localize`Ticket prices`,
    stadiumTitle: $localize`Ticket prices`,
  },
  { id: 'documents', title: $localize`Documents and payout` },
];

export const stepTitle = (step: StepId, kind: Property['kind']): string => {
  const info = STEPS.find((s) => s.id === step)!;
  const own = {
    stay: info.title,
    restaurant: info.restaurantTitle,
    hall: info.hallTitle,
    cinema: info.cinemaTitle,
    seminar: info.seminarTitle,
    stadium: info.stadiumTitle,
  }[kind];
  return own ?? info.title;
};

export interface QualityItem {
  step: StepId;
  text: string;
  points: number;
  /** Required items must be done before the property can be sent for review. */
  required: boolean;
  done: boolean;
}

export interface Quality {
  score: number;
  missing: QualityItem[];
  canSubmit: boolean;
}

/**
 * Scores a listing out of 100 and lists what is missing, with the step that fixes it.
 * `unitCount` is the tables, spaces or screens drawn, and `unpriced` the ones without a price.
 */
export const listingQuality = (p: Property, unitCount: number, unpriced = 0): Quality => {
  const stay = p.kind === 'stay';
  const hall = p.kind === 'hall';
  const seated = isSeated(p.kind) ? ROOM_WORDS[p.kind].one : null;
  const d = p.documents;
  const day = today();
  const photos = p.photos.filter((x) => !isPlan(x)).length;
  const dishes = p.menu.filter((m) => m.on).length;
  const check = (
    step: StepId,
    points: number,
    required: boolean,
    done: boolean,
    text: string,
  ): QualityItem => ({
    step,
    points,
    required,
    done,
    text,
  });

  const items: QualityItem[] = [
    check('basic', 8, true, !!p.name.trim(), $localize`Add the property name`),
    check(
      'basic',
      8,
      true,
      p.basic.emailVerified && p.basic.mobileVerified,
      $localize`Verify the email and mobile number`,
    ),
    check(
      'basic',
      6,
      false,
      p.basic.description.trim().length >= 60,
      $localize`Write a description of at least 60 characters`,
    ),
    check(
      'location',
      10,
      true,
      !!p.location.address && !!p.location.city,
      $localize`Add the address`,
    ),
    check('location', 4, false, !!p.location.directions, $localize`Add directions for guests`),
    stay
      ? check('units', 12, true, p.roomTypes.length > 0, $localize`Add at least one room type`)
      : check(
          'units',
          12,
          true,
          unitCount > 0,
          seated
            ? $localize`Draw the seats of at least one ${seated}:seated:`
            : $localize`Draw at least one ${hall ? $localize`space` : $localize`table`}:word:`,
        ),
    // Seated venues have no details of their own to add, so amenities count for all six points.
    check(
      'amenities',
      seated ? 6 : 3,
      false,
      p.amenities.length >= 4,
      $localize`Choose at least 4 amenities`,
    ),
    ...(seated
      ? []
      : [
          stay
            ? check(
                'units',
                3,
                false,
                p.roomTypes.length > 0 &&
                  p.roomTypes.every((r) => r.bedroom.length && r.bathroom.length),
                $localize`Describe the bedroom and bathroom of every room`,
              )
            : hall
              ? check(
                  'amenities',
                  3,
                  true,
                  p.eventTypes.length > 0,
                  $localize`Choose the events you accept`,
                )
              : check(
                  'amenities',
                  3,
                  false,
                  p.styles.length > 0,
                  $localize`Choose the style of the place`,
                ),
        ]),
    check('photos', 10, true, photos >= 3, $localize`Add at least 3 photos`),
    check('photos', 6, false, photos >= 6, $localize`Add 6 or more photos`),
    stay
      ? check(
          'policies',
          6,
          true,
          !!p.policies.checkIn && !!p.policies.checkOut,
          $localize`Set check-in and check-out times`,
        )
      : check(
          'policies',
          6,
          true,
          !!p.policies.opens && !!p.policies.closes,
          $localize`Set the opening hours`,
        ),
    stay
      ? check(
          'pricing',
          12,
          true,
          p.roomTypes.length > 0 && p.roomTypes.every((r) => r.basePrice > 0),
          $localize`Set a base price for every room type`,
        )
      : hall || seated
        ? check(
            'pricing',
            12,
            true,
            unitCount > 0 && unpriced === 0,
            seated
              ? $localize`Set a price for every seat type of each ${seated}:seated:`
              : $localize`Set a day rate for every space`,
          )
        : check(
            'pricing',
            12,
            true,
            dishes >= 3 && p.dining.pricePerPerson > 0,
            $localize`Add 3 dishes that are on the menu, and a price per person`,
          ),
    check(
      'documents',
      6,
      true,
      !!d.pan && !!d.ownershipProof && (!d.leased || d.leaseExpires >= day),
      d.leased
        ? $localize`Add PAN, the lease, and a lease end date that has not passed`
        : $localize`Add PAN and proof of ownership or lease`,
    ),
    check(
      'documents',
      4,
      true,
      !!d.accountNumber && !!d.ifsc,
      $localize`Add the bank account for payouts`,
    ),
    p.kind !== 'restaurant'
      ? check('documents', 2, true, !d.gstRegistered || !!d.gstin, $localize`Add the GSTIN`)
      : check(
          'documents',
          2,
          true,
          /^\d{14}$/.test(d.fssai) && d.fssaiExpires >= day && (!d.gstRegistered || !!d.gstin),
          $localize`Add the 14-digit FSSAI licence with an end date that has not passed, and GSTIN if registered`,
        ),
  ];

  const missing = items.filter((i) => !i.done);
  return {
    score: items.filter((i) => i.done).reduce((sum, i) => sum + i.points, 0),
    missing,
    canSubmit: missing.every((i) => !i.required),
  };
};
