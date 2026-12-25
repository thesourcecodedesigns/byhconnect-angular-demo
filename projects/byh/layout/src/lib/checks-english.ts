import type { LayoutText } from './text';

/** `checkLayout` uses these unless it gets others. */
export const checksEnglish = (): LayoutText['checks'] => ({
  noTables: $localize`:@@layout.checks.noTables:Add at least one table.`,
  noSpaces: $localize`:@@layout.checks.noSpaces:Add at least one space.`,
  noRows: $localize`:@@layout.checks.noRows:Add at least one row.`,
  tooManyTables: (floor, most) =>
    $localize`:@@layout.checks.tooManyTables:Floor ${floor}:floor: has more than ${most}:most: tables.`,
  tooManySpaces: (floor, most) =>
    $localize`:@@layout.checks.tooManySpaces:Floor ${floor}:floor: has more than ${most}:most: spaces.`,
  tooManySeats: (floor, most) =>
    $localize`:@@layout.checks.tooManySeats:${floor}:floor: has more than ${most}:most: seats.`,
  table: (label) =>
    label
      ? $localize`:@@layout.checks.table:Table ${label}:label:`
      : $localize`:@@layout.checks.table.none:A table without a number`,
  tableInText: (label) =>
    label
      ? $localize`:@@layout.checks.tableInText:table ${label}:label:`
      : $localize`:@@layout.checks.tableInText.none:a table without a number`,
  space: (label) => label || $localize`:@@layout.checks.space.none:A space without a name`,
  landmark: (label) => label || $localize`:@@layout.checks.landmark.none:A landmark`,
  landmarkInText: (label) => label || $localize`:@@layout.checks.landmarkInText.none:a landmark`,
  noNumber: $localize`:@@layout.checks.noNumber:A table has no number.`,
  noName: $localize`:@@layout.checks.noName:A space has no name.`,
  tooLong: (name, most) =>
    $localize`:@@layout.checks.tooLong:${name}:name:: use ${most}:most: characters or fewer.`,
  numberTwice: (name) =>
    $localize`:@@layout.checks.numberTwice:${name}:name:: this number is used more than once.`,
  nameTwice: (name) =>
    $localize`:@@layout.checks.nameTwice:${name}:name:: this name is used more than once.`,
  noSeats: (name) => $localize`:@@layout.checks.noSeats:${name}:name: needs at least one seat.`,
  noCapacity: (name) => $localize`:@@layout.checks.noCapacity:${name}:name: needs a capacity.`,
  noSection: (name) => $localize`:@@layout.checks.noSection:${name}:name: needs a section.`,
  outside: (name) => $localize`:@@layout.checks.outside:${name}:name: is outside the floor.`,
  overlaps: (name, other) =>
    $localize`:@@layout.checks.overlaps:${name}:name: overlaps ${other}:other:.`,

  tooManyStands: (most, stands) =>
    $localize`:@@layout.checks.tooManyStands:Use up to ${most}:most: stands. There are ${stands}:stands:.`,
  standTwice: (stand) =>
    $localize`:@@layout.checks.standTwice:Two stands are called ${stand}:stand:.`,
  emptyStand: (stand) => $localize`:@@layout.checks.emptyStand:${stand}:stand: has no seats.`,
  inStand: (stand, message) => `${stand}: ${message}`,
  rowTwice: (row) => $localize`:@@layout.checks.rowTwice:Row ${row}:row: is used more than once.`,
  rowNoTier: (row) => $localize`:@@layout.checks.rowNoTier:Row ${row}:row: needs a tier.`,
  rowOutside: (row) => $localize`:@@layout.checks.rowOutside:Row ${row}:row: is outside the plan.`,
  rowOverlaps: (row, landmark) =>
    $localize`:@@layout.checks.rowOverlaps:Row ${row}:row: overlaps ${landmark}:landmark:.`,
  rowsOverlap: (row, other) =>
    $localize`:@@layout.checks.rowsOverlap:Row ${row}:row: overlaps row ${other}:other:.`,
  seatsOverlap: (row) => $localize`:@@layout.checks.seatsOverlap:Seats overlap in row ${row}:row:.`,
});
