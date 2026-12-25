import { parseIsoDate, toIsoDate } from '../dates';
import type { RefundStage, RefundTrack } from '../models';

/** Banks take 5 to 7 working days, as the guest app says. */
export const REFUND_DAYS = 7;

/** Working days between two dates, Monday to Friday. Public holidays are not known here. */
export const workingDays = (from: string, to: string): number => {
  let n = 0;
  const d = parseIsoDate(from);
  for (d.setDate(d.getDate() + 1); toIsoDate(d) <= to; d.setDate(d.getDate() + 1))
    if (d.getDay() % 6) n++;
  return n;
};

/** The bank has had the refund for longer than guests are told. */
export const isLate = (r: RefundTrack, day: string): boolean =>
  r.stage === 'sent' && !!r.sentAt && workingDays(toIsoDate(new Date(r.sentAt)), day) > REFUND_DAYS;

/** Someone at Book Your Hour has to do something. */
export const needsHelp = (r: RefundTrack, day: string): boolean =>
  r.stage === 'failed' || isLate(r, day);

export const REFUND_TEXT: Record<RefundStage, string> = {
  started: $localize`Being prepared`,
  sent: $localize`With the bank`,
  reached: $localize`Reached the guest`,
  failed: $localize`Refused by the bank`,
};
