import type { LayoutText } from '@byh/layout';

export const stadiumEnglish = (): LayoutText['stadium'] => ({
  map: $localize`:@@layout.stadium.map:Stands around the ground`,
  keys: $localize`:@@layout.stadium.keys:Arrow keys go from one stand to the next.`,
  closed: $localize`:@@layout.stadium.closed:Closed`,
  full: $localize`:@@layout.stadium.full:Full`,
  left: (free) => $localize`:@@layout.stadium.left:${free}:free: left`,
  // The map says it is a stand.
  short: (label) => {
    const words = [
      // Drawings that were made in English.
      'Stand',
      'Upper',
      $localize`:@@layout.stadium.short.stand:Stand`,
      $localize`:@@layout.stadium.short.upper:Upper`,
    ];
    const word = words.find((w) => label.toLowerCase().startsWith(`${w.toLowerCase()} `));
    return word ? label.slice(word.length + 1) : label;
  },
  stand: (label, category, state) =>
    `${label}, ${category || $localize`:@@layout.stadium.noCategory:no category`}, ${state}`,
  seats: (seats) => $localize`:@@layout.stadium.seats:${seats}:seats: seats`,
  seatsFree: (free, seats) =>
    $localize`:@@layout.stadium.seatsFree:${free}:free: of ${seats}:seats: seats free`,
});
