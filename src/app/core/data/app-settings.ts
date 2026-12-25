import { inr } from '../../ui/inr.pipe';
import type {
  AppSettings,
  CancellationPolicy,
  CancellationPolicyId,
  PolicyVersion,
  PropertyKind,
  StayCharge,
  TicketRules,
} from '../models';
import { ticketRules } from './event-rules';
import { defaultPrices } from './price';
import { buildCities } from './cities';
import { AMENITIES, TYPE_OPTIONS, isSeated } from './reference.data';

/** The refund steps and order limits of the guest app, until the super admin changes them. */
export const defaultTickets = (): TicketRules => ({
  movieHours: 4,
  fullDays: 7,
  halfDays: 2,
  maxSeats: { hall: 6, cinema: 10, seminar: 6, stadium: 6 },
});

/** What applies until the super admin changes it. */
export const buildSettings = (from: string): AppSettings => ({
  tableHold: 200,
  acceptHours: 2,
  payHours: 2,
  alertDays: 30,
  idDays: 90,
  priceVersions: [{ from, by: 'Book Your Hour', rules: defaultPrices() }],
  policyVersions: [
    {
      from,
      by: 'Book Your Hour',
      tickets: defaultTickets(),
      policies: [
        {
          id: 'standard',
          name: 'Standard',
          on: true,
          stayHours: 48,
          stayHalfHours: 24,
          stayCharge: 'full',
          tableHours: 48,
          tableLateHours: 4,
          tableHalfHours: 2,
          hallDays: 30,
          hallHalfDays: 15,
        },
        {
          id: 'flexible',
          name: 'Flexible',
          on: true,
          stayHours: 24,
          stayHalfHours: 0,
          stayCharge: 'one-night',
          tableHours: 4,
          tableLateHours: 4,
          tableHalfHours: 0,
          hallDays: 15,
          hallHalfDays: 7,
        },
        {
          id: 'moderate',
          name: 'Moderate',
          on: true,
          stayHours: 72,
          stayHalfHours: 0,
          stayCharge: 'one-night',
          tableHours: 12,
          tableLateHours: 12,
          tableHalfHours: 0,
          hallDays: 30,
          hallHalfDays: 15,
        },
        {
          id: 'strict',
          name: 'Strict',
          on: true,
          stayHours: 168,
          stayHalfHours: 0,
          stayCharge: 'half',
          tableHours: 24,
          tableLateHours: 24,
          tableHalfHours: 0,
          hallDays: 60,
          hallHalfDays: 30,
        },
      ],
    },
  ],
  amenities: structuredClone(AMENITIES),
  types: TYPE_OPTIONS.map((t) => ({ ...t, on: true })),
  cities: buildCities(),
});

export const STAY_CHARGES: Record<StayCharge, string> = {
  'one-night': 'one night is charged',
  half: 'half the stay is charged',
  full: 'the full stay is charged',
};

export const countOf = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** 24 hours stays in hours, as guests know it. Longer whole days read as days. */
const before = (hours: number): string =>
  hours > 24 && hours % 24 === 0 ? countOf(hours / 24, 'day') : countOf(hours, 'hour');

/** The rule as guests and vendors read it. */
export const policyText = (
  p: CancellationPolicy,
  kind: PropertyKind,
  hold: number,
  tickets: TicketRules,
): string => {
  if (kind === 'stay') {
    const middle = p.stayHalfHours
      ? `, half the stay is charged until ${before(p.stayHalfHours)} before`
      : '';
    return `Free until ${before(p.stayHours)} before check-in${middle}, then ${STAY_CHARGES[p.stayCharge]}`;
  }
  if (isSeated(kind)) return ticketRules(kind, tickets);
  if (kind === 'restaurant') {
    const late =
      p.tableLateHours < p.tableHours ? ` (${before(p.tableLateHours)} when booked later)` : '';
    const middle = p.tableHalfHours
      ? `, half the ${inr(hold)} hold back until ${before(p.tableHalfHours)} before`
      : '';
    return `Free until ${before(p.tableHours)} before the booking${late}${middle}, then the ${middle ? '' : `${inr(hold)} `}hold is kept`;
  }
  return `Free until ${countOf(p.hallDays, 'day')} before the event, half the advance back until ${countOf(p.hallHalfDays, 'day')} before`;
};

/** What was in force at a moment, or the latest when no moment is given. */
export const versionAt = <T extends { from: string }>(versions: T[], at?: string): T =>
  (at ? versions.filter((v) => v.from <= at).at(-1) : undefined) ?? versions.at(-1)!;

/** The policy in force at a moment, or the latest one when no moment is given. */
export const policyAt = (
  versions: PolicyVersion[],
  id: CancellationPolicyId,
  at?: string,
): CancellationPolicy => {
  const latest = versions.at(-1)!;
  const find = (v: PolicyVersion) => v.policies.find((p) => p.id === id);
  // A listing may have moved to a policy that is newer than the booking.
  return find(versionAt(versions, at)) ?? find(latest) ?? latest.policies[0];
};
