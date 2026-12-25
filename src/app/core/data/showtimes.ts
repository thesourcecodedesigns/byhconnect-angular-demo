import { addDays, toMinutes, toTime, today } from '../dates';

/** Minutes before a movie when its doors open. This also leaves time to clean the screen. */
export const DOORS_BEFORE = 15;
/** The longest run a partner can add at once. */
export const MAX_RUN_DAYS = 31;

const DAY_MINUTES = 24 * 60;

export interface Showtime {
  date: string;
  time: string;
}

export interface BusySlot {
  from: number;
  to: number;
  label: string;
}

export interface ShowtimePlan {
  add: Showtime[];
  skip: (Showtime & { why: string })[];
}

export const doorsOpen = (time: string): string =>
  toTime(Math.max(0, toMinutes(time) - DOORS_BEFORE));

export const datesOfRun = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < MAX_RUN_DAYS; d = addDays(d, 1)) out.push(d);
  return out;
};

/**
 * Which showtimes of a run fit on one screen. Each one that fits takes its slot,
 * so two times of the same run cannot overlap either.
 */
export const planShowtimes = (
  dates: string[],
  times: string[],
  minutes: number,
  busyOn: (date: string) => BusySlot[],
  now = new Date(),
): ShowtimePlan => {
  const plan: ShowtimePlan = { add: [], skip: [] };
  const clock = now.getHours() * 60 + now.getMinutes();
  for (const date of dates) {
    const busy = [...busyOn(date)];
    for (const time of [...new Set(times)].sort()) {
      const start = toMinutes(time);
      if (date < today() || (date === today() && start <= clock)) {
        plan.skip.push({ date, time, why: $localize`this time has passed` });
        continue;
      }
      const slot = {
        from: toMinutes(doorsOpen(time)),
        to: Math.min(DAY_MINUTES, start + minutes),
        label: $localize`another show in this run`,
      };
      const clash = busy.find((b) => b.from < slot.to && slot.from < b.to);
      if (clash)
        plan.skip.push({
          date,
          time,
          why: $localize`the screen is in use for ${clash.label}:label:`,
        });
      else {
        plan.add.push({ date, time });
        busy.push(slot);
      }
    }
  }
  return plan;
};
