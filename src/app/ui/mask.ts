/** Hides all but the last four characters of a sensitive value. */
export const mask = (value: string): string =>
  value ? `•••• ${value.slice(-4)}` : $localize`Not added`;
