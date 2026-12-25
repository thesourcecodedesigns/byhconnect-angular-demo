import type { LayoutText } from '@byh/layout';

export const stadiumEditorEnglish = (): LayoutText['stadiumEditor'] => ({
  summary: (n, gate) => {
    const seats =
      n === 1
        ? $localize`:@@layout.stadiumEditor.seats.one:1 seat`
        : $localize`:@@layout.stadiumEditor.seats.many:${n}:count: seats`;
    return gate
      ? $localize`:@@layout.stadiumEditor.summary.gate:${seats}:seats:, Gate ${gate}:gate:`
      : seats;
  },
  copyStand: $localize`:@@layout.stadiumEditor.copyStand:Copy stand`,
  emptyStand: $localize`:@@layout.stadiumEditor.emptyStand:Empty stand`,
  name: $localize`:@@layout.stadiumEditor.name:Stand name`,
  gate: $localize`:@@layout.stadiumEditor.gate:Gate`,
  ring: $localize`:@@layout.stadiumEditor.ring:Tier`,
  rings: {
    lower: $localize`:@@layout.stadiumEditor.rings.lower:Lower`,
    upper: $localize`:@@layout.stadiumEditor.rings.upper:Upper`,
  },
  category: $localize`:@@layout.stadiumEditor.category:Ticket category of all rows`,
  different: $localize`:@@layout.stadiumEditor.different:Different rows`,
  change: (label) => $localize`:@@layout.stadiumEditor.change:Change ${label}:label:`,
  move: $localize`:@@layout.stadiumEditor.move:Move around the ground`,
  anticlockwise: $localize`:@@layout.stadiumEditor.anticlockwise:Move anticlockwise`,
  clockwise: $localize`:@@layout.stadiumEditor.clockwise:Move clockwise`,
  removeStand: $localize`:@@layout.stadiumEditor.removeStand:Remove stand`,
  removeNamed: (label) => $localize`:@@layout.stadiumEditor.removeNamed:Remove ${label}:label:`,
  askRemoveStand: (label) =>
    $localize`:@@layout.stadiumEditor.askRemoveStand:Remove ${label}:label:?`,
  hint: $localize`:@@layout.stadiumEditor.hint:Choose the stand above to change its name, gate and category. Select a seat to change its row. Drag a row, or use the arrow keys once a seat is selected, to move it. Hold Shift, or draw a box, to select several seats.`,
  newStand: (letter) => $localize`:@@layout.stadiumEditor.newStand:Stand ${letter}:letter:`,
  pitch: $localize`:@@layout.stadiumEditor.pitch:Pitch`,
});
