import type { LayoutText } from '@byh/layout';

export const seatsEditorEnglish = (): LayoutText['seatsEditor'] => ({
  levels: $localize`:@@layout.seatsEditor.levels:Levels`,
  level: $localize`:@@layout.seatsEditor.level:Level`,
  levelName: $localize`:@@layout.seatsEditor.levelName:Level name`,
  hint: $localize`:@@layout.seatsEditor.hint:Select a seat to change its row. Drag a row, or use the arrow keys once a seat is selected, to move it. Hold Shift, or draw a box, to select several seats.`,
  removeLevel: $localize`:@@layout.seatsEditor.removeLevel:Remove level`,
  askRemoveLevel: (label) =>
    $localize`:@@layout.seatsEditor.askRemoveLevel:Remove ${label}:label:?`,
  row: (row) => $localize`:@@layout.seatsEditor.row:Row ${row}:row:`,
  rowInText: (row) => $localize`:@@layout.seatsEditor.rowInText:row ${row}:row:`,
  changeRow: (row) => $localize`:@@layout.seatsEditor.changeRow:Change row ${row}:row:`,
  removeSeat: (label) => $localize`:@@layout.seatsEditor.removeSeat:Remove seat ${label}:label:`,
  removeRow: (row) => $localize`:@@layout.seatsEditor.removeRow:Remove row ${row}:row:`,
  putBack: (removed) =>
    removed === 1
      ? $localize`:@@layout.seatsEditor.putBack.one:Put back 1 removed seat`
      : $localize`:@@layout.seatsEditor.putBack.many:Put back ${removed}:count: removed seats`,
  rowExists: (row) => $localize`:@@layout.seatsEditor.rowExists:Row ${row}:row: already exists.`,
  rowLetters: $localize`:@@layout.seatsEditor.rowLetters:Use 1 to 3 letters for a row.`,

  rowName: $localize`:@@layout.seatsEditor.rowName:Row`,
  seats: $localize`:@@layout.seatsEditor.seats:Seats`,
  tier: $localize`:@@layout.seatsEditor.tier:Tier`,
  category: $localize`:@@layout.seatsEditor.category:Category`,
  noTier: $localize`:@@layout.seatsEditor.noTier:No tier`,
  aisles: $localize`:@@layout.seatsEditor.aisles:Aisles`,
  aisleChoices: [
    $localize`:@@layout.seatsEditor.aisles.none:None`,
    $localize`:@@layout.seatsEditor.aisles.middle:Middle`,
    $localize`:@@layout.seatsEditor.aisles.sides:Two sides`,
  ],
  shape: $localize`:@@layout.seatsEditor.shape:Shape of the rows`,
  shapes: {
    straight: $localize`:@@layout.seatsEditor.shapes.straight:Straight`,
    gentle: $localize`:@@layout.seatsEditor.shapes.gentle:Slightly curved`,
    strong: $localize`:@@layout.seatsEditor.shapes.strong:Strongly curved`,
    angled: $localize`:@@layout.seatsEditor.shapes.angled:Sides angled`,
  },

  rowsIn: (floor) => $localize`:@@layout.seatsEditor.rowsIn:Rows in ${floor}:floor:`,
  rowSummary: (seats, tier) =>
    seats === 1
      ? $localize`:@@layout.seatsEditor.rowSummary.one:1 seat, ${tier}:tier:`
      : $localize`:@@layout.seatsEditor.rowSummary.many:${seats}:seats: seats, ${tier}:tier:`,
  noRows: $localize`:@@layout.seatsEditor.noRows:No rows here yet.`,
  phone: $localize`:@@layout.seatsEditor.phone:Open this page on a tablet or computer to move rows and take out single seats.`,

  addRows: $localize`:@@layout.seatsEditor.addRows:Add rows`,
  rows: $localize`:@@layout.seatsEditor.rows:Rows`,
  seatsInEach: $localize`:@@layout.seatsEditor.seatsInEach:Seats in each`,
  addSeats: (seats) =>
    seats === 1
      ? $localize`:@@layout.seatsEditor.addSeats.one:Add 1 seat`
      : $localize`:@@layout.seatsEditor.addSeats.many:Add ${seats}:seats: seats`,

  tiers: $localize`:@@layout.seatsEditor.tiers:Price tiers`,
  tiersHint: $localize`:@@layout.seatsEditor.tiersHint:You set the price of each tier for every show.`,
  tierExample: $localize`:@@layout.seatsEditor.tierExample:New tier, such as Student`,
  categories: $localize`:@@layout.seatsEditor.categories:Ticket categories`,
  categoriesHint: $localize`:@@layout.seatsEditor.categoriesHint:Stands at the same price share a category. You set the prices for every match.`,
  categoryExample: $localize`:@@layout.seatsEditor.categoryExample:New, such as Family`,
  tierName: (label) => $localize`:@@layout.seatsEditor.tierName:Tier name, now ${label}:label:`,
  newTier: $localize`:@@layout.seatsEditor.newTier:New tier name`,
  removeTier: (label) => $localize`:@@layout.seatsEditor.removeTier:Remove ${label}:label:`,
  tierInUse: $localize`:@@layout.seatsEditor.tierInUse:Move its rows to another tier first.`,

  newLevel: (count) =>
    count === 2
      ? $localize`:@@layout.seatsEditor.newLevel.second:Balcony`
      : count === 3
        ? $localize`:@@layout.seatsEditor.newLevel.third:Upper balcony`
        : $localize`:@@layout.seatsEditor.newLevel.other:Level ${count}:count:`,
});
