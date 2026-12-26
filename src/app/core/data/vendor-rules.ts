import type {
  AppSettings,
  Booking,
  Property,
  PropertyKind,
  RuleId,
  SpaceDuration,
  VendorRules,
} from '../models';
import { toMinutes } from '../dates';
import { versionAt } from './app-settings';
import { DURATION_IDS } from './spaces';

/** The rules each kind of property has. Those that sell only tickets have none. */
export const KIND_RULES: Partial<Record<PropertyKind, RuleId[]>> = {
  stay: ['lateCheckOut', 'extraNights', 'payTime', 'dateLock'],
  restaurant: ['tableHold', 'dateLock'],
  hall: ['shortEvents', 'extraHallHours', 'hallAdvance', 'dateLock'],
};

export const RULE_NAMES: Record<RuleId, string> = {
  lateCheckOut: $localize`Late check-out`,
  extraNights: $localize`Extra nights`,
  extraHallHours: $localize`Extra hours`,
  shortEvents: $localize`Shorter events`,
  hallAdvance: $localize`Advance`,
  tableHold: $localize`Table hold`,
  payTime: $localize`Time to pay`,
  dateLock: $localize`Changing the date`,
};

/** Works out a share in whole percent, so 57% of ₹50 does not lose a paisa to rounding. */
export const toPercent = (share: number): number => Math.round(share * 100);
export const partOf = (amount: number, share: number): number =>
  Math.round((amount * toPercent(share)) / 100);

/** What applies to a vendor that has not changed a rule. The super admin sets four of them. */
export const startingRules = (settings: AppSettings, at?: string): VendorRules => {
  const { durations, advancePart, advanceStep } = versionAt(settings.priceVersions, at).rules;
  return {
    lateCheckOut: { enabled: true, hourShare: 0.1, maxHours: 6 },
    extraNights: { enabled: true, maxNights: 7 },
    extraHallHours: { enabled: true, hourShare: 0.1, maxHours: 12 },
    shortEvents: {
      enabled: true,
      fourHours: durations['4-hours'].percent / 100,
      halfDay: durations['half-day'].percent / 100,
    },
    hallAdvance: { enabled: true, share: 1 / advancePart, roundTo: advanceStep },
    tableHold: { enabled: true, amount: settings.tableHold },
    payTime: { enabled: true, hours: settings.payHours },
    dateLock: { enabled: true },
  };
};

/** All rules of a property, now or as they were at a moment. */
export const rulesOf = (
  property: Pick<Property, 'ruleVersions'> | undefined,
  settings: AppSettings,
  at?: string,
): VendorRules => {
  const versions = property?.ruleVersions ?? [];
  const own = at ? versions.filter((v) => v.from <= at).at(-1) : versions.at(-1);
  return { ...startingRules(settings, at), ...own?.rules };
};

/** The moment whose rules a booking keeps. */
export const rulesMoment = (b: Booking): string => b.rulesAt ?? b.createdAt;

/** The part of a hall's day rate that an event of this length costs. */
export const eventShare = (duration: SpaceDuration, { shortEvents }: VendorRules): number => {
  if (duration === 'full-day' || !shortEvents.enabled) return 1;
  return duration === 'half-day' ? shortEvents.halfDay : shortEvents.fourHours;
};

/**
 * Hall rental for any number of hours: the longest usual length that fits, plus extra hours.
 * Up to a full day it never costs more than the full day.
 */
export const hallRental = (
  dayRate: number,
  hours: number,
  rules: VendorRules,
  lengths: Record<SpaceDuration, { hours: number }>,
): number => {
  const fits = DURATION_IDS.filter((d) => lengths[d].hours <= hours).at(-1) ?? DURATION_IDS[0];
  const share =
    eventShare(fits, rules) +
    Math.max(0, hours - lengths[fits].hours) * rules.extraHallHours.hourShare;
  return partOf(dayRate, hours <= lengths['full-day'].hours ? Math.min(1, share) : share);
};

/** The part of the total, tax included, that is paid in the app to hold the date. */
export const hallAdvance = (total: number, { hallAdvance: rule }: VendorRules): number => {
  if (!rule.enabled) return 0;
  // A third of 9,000 must not become 3,000.0000001 and round up.
  const steps = Math.ceil(Number(((total * rule.share) / rule.roundTo).toFixed(6)));
  return Math.min(total, steps * rule.roundTo);
};

/** What is paid in the app to hold a table. */
export const tableHold = ({ tableHold: rule }: VendorRules): number =>
  rule.enabled ? rule.amount : 0;

/** When a visit ends, in the time of the property. */
export const visitEnd = (b: Booking, checkOut: string): Date => {
  const [y, m, d] = b.end.split('-').map(Number);
  const minutes =
    b.kind === 'stay'
      ? toMinutes(checkOut) + (b.late?.hours ?? 0) * 60
      : toMinutes(b.time ?? '00:00') + (b.hours ?? 0) * 60;
  return new Date(y, m - 1, d, 0, minutes);
};

/** Until when a guest can pay after the property has said yes. */
export const payDeadline = (b: Booking, checkOut: string, { payTime }: VendorRules): string =>
  (payTime.enabled
    ? new Date(Date.now() + payTime.hours * 3_600_000)
    : visitEnd(b, checkOut)
  ).toISOString();
