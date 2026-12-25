import type { Booking } from '../models';

/** The guest app puts this in front of the booking details in every QR code. */
const QR_PREFIX = 'HOURLY:';
const CODE = /\b(?:HTL|DIN|HAL|EVT)\d{7}\b/;

/** What the QR code of a booking says. The real app must sign this, so that nobody can make one up. */
export const qrText = (b: Pick<Booking, 'code'>): string => QR_PREFIX + b.code;

/** The booking code in a scanned QR code, or null when it is not one of ours. */
export const codeFromQr = (text: string): string | null => {
  const found = text.trim().toUpperCase();
  return found.startsWith(QR_PREFIX) || new RegExp(`^${CODE.source}$`).test(found)
    ? (CODE.exec(found)?.[0] ?? null)
    : null;
};

/** Why these guests cannot be checked in now, or null when they can. `day` is today. */
export const arrivalProblem = (b: Booking, day: string): string | null => {
  switch (b.status) {
    case 'confirmed':
      if (b.start > day) return $localize`This booking is for a later date.`;
      return (b.kind === 'stay' ? b.end <= day : b.start < day)
        ? $localize`This booking is for an earlier date.`
        : null;
    case 'checked-in':
      return $localize`These guests have already checked in.`;
    case 'completed':
      return b.kind === 'ticket'
        ? $localize`This ticket has been used and cannot be scanned again.`
        : $localize`This visit is over.`;
    case 'no-show':
      return $localize`This booking was marked as a no-show.`;
    case 'cancelled':
      return $localize`This booking was cancelled.`;
    default:
      return $localize`This booking is not confirmed.`;
  }
};

/** A second scan this soon is usually the same one read twice, so staff confirm it. */
export const RESCAN_MINUTES = 2;

export type GateScan = 'enter' | 'leave' | 'ask' | { problem: string };

/**
 * What a scan at the gate does. One ticket lets the whole group in on the first scan and out on
 * the second. After that it is used up, because there is no way back in.
 */
export const gateScan = (b: Booking, day: string, now: Date): GateScan => {
  if (b.status === 'checked-in') {
    const inside = b.arrivedAt ? now.getTime() - Date.parse(b.arrivedAt) : Infinity;
    return inside < RESCAN_MINUTES * 60_000 ? 'ask' : 'leave';
  }
  const problem = arrivalProblem(b, day);
  return problem ? { problem } : 'enter';
};
