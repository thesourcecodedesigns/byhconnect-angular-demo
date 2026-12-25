import { inr } from '../../ui/inr.pipe';
import type {
  AppSettings,
  CancellationPolicy,
  CancellationPolicyId,
  PolicyVersion,
  PropertyKind,
  StayCharge,
} from '../models';
import { ticketRules } from './event-rules';
import { AMENITIES, TYPE_OPTIONS, isSeated } from './reference.data';

/** What applies until the super admin changes it. */
export const buildSettings = (from: string): AppSettings => ({
  tableHold: 200,
  acceptHours: 2,
  payHours: 2,
  alertDays: 30,
  policyVersions: [
    {
      from,
      by: 'Book Your Hour',
      policies: [
        {
          id: 'flexible',
          name: 'Flexible',
          on: true,
          stayHours: 24,
          stayCharge: 'one-night',
          tableHours: 4,
          hallDays: 15,
          hallHalfDays: 7,
        },
        {
          id: 'moderate',
          name: 'Moderate',
          on: true,
          stayHours: 72,
          stayCharge: 'one-night',
          tableHours: 12,
          hallDays: 30,
          hallHalfDays: 15,
        },
        {
          id: 'strict',
          name: 'Strict',
          on: true,
          stayHours: 168,
          stayCharge: 'half',
          tableHours: 24,
          hallDays: 60,
          hallHalfDays: 30,
        },
      ],
    },
  ],
  amenities: structuredClone(AMENITIES),
  types: TYPE_OPTIONS.map((t) => ({ ...t, on: true })),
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
export const policyText = (p: CancellationPolicy, kind: PropertyKind, hold: number): string => {
  if (kind === 'stay')
    return `Free until ${before(p.stayHours)} before check-in, then ${STAY_CHARGES[p.stayCharge]}`;
  if (isSeated(kind)) return ticketRules(kind);
  if (kind === 'restaurant')
    return `Free until ${before(p.tableHours)} before the booking, then the ${inr(hold)} hold is kept`;
  return `Free until ${countOf(p.hallDays, 'day')} before the event, half the advance back until ${countOf(p.hallHalfDays, 'day')} before`;
};

/** The policy in force at a moment, or the latest one when no moment is given. */
export const policyAt = (
  versions: PolicyVersion[],
  id: CancellationPolicyId,
  at?: string,
): CancellationPolicy => {
  const latest = versions.at(-1)!;
  const then = at ? versions.filter((v) => v.from <= at).at(-1) : latest;
  const find = (v?: PolicyVersion) => v?.policies.find((p) => p.id === id);
  // A listing may have moved to a policy that is newer than the booking.
  return find(then) ?? find(latest) ?? latest.policies[0];
};
