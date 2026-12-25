import type { LayoutText } from '@byh/layout';

export const tablesEnglish = (): LayoutText['tables'] => ({
  floor: (label) => $localize`:@@layout.tables.floor:Floor ${label}:label:`,
  table: (label, n, state) => {
    const table = label
      ? $localize`:@@layout.tables.table:Table ${label}:label:`
      : $localize`:@@layout.tables.table.none:Table without a number`;
    const seats =
      n === 1
        ? $localize`:@@layout.tables.seats.one:1 seat`
        : $localize`:@@layout.tables.seats.many:${n}:count: seats`;
    return `${table}, ${seats}, ${state}`;
  },
  space: (label, guests, state) => {
    const space = label || $localize`:@@layout.tables.space.none:Space without a name`;
    return $localize`:@@layout.tables.space:${space}:space:, up to ${guests}:guests: guests, ${state}:state:`;
  },
  upTo: (guests) => $localize`:@@layout.tables.upTo:up to ${guests}:guests:`,
  out: $localize`:@@layout.tables.out:out`,
});
