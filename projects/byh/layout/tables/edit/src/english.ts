import type { LayoutText } from '@byh/layout';

export const tablesEditorEnglish = (): LayoutText['tablesEditor'] => ({
  floors: $localize`:@@layout.tablesEditor.floors:Floors`,
  floor: $localize`:@@layout.tablesEditor.floor:Floor`,
  addTable: $localize`:@@layout.tablesEditor.addTable:Table`,
  addSpace: $localize`:@@layout.tablesEditor.addSpace:Space`,
  addGrid: $localize`:@@layout.tablesEditor.addGrid:Grid of tables`,
  grid: (tables, seats, shape) =>
    shape === 'round'
      ? $localize`:@@layout.tablesEditor.grid.round:${tables}:tables: round tables for ${seats}:seats:`
      : shape === 'long'
        ? $localize`:@@layout.tablesEditor.grid.long:${tables}:tables: long tables for ${seats}:seats:`
        : $localize`:@@layout.tablesEditor.grid.square:${tables}:tables: tables for ${seats}:seats:`,
  tablesOn: (floor) => $localize`:@@layout.tablesEditor.tablesOn:Tables on ${floor}:floor:`,
  spacesOn: (floor) => $localize`:@@layout.tablesEditor.spacesOn:Spaces on ${floor}:floor:`,
  noneYet: ({ many }) =>
    $localize`:@@layout.tablesEditor.noneYet:No ${many}:many: on this floor yet.`,
  phone: ({ many }) =>
    $localize`:@@layout.tablesEditor.phone:Open this page on a tablet or computer to drag ${many}:many: around the floor.`,

  number: $localize`:@@layout.tablesEditor.number:Number`,
  seats: $localize`:@@layout.tablesEditor.seats:Seats`,
  name: $localize`:@@layout.tablesEditor.name:Name`,
  guests: $localize`:@@layout.tablesEditor.guests:Guests`,
  section: $localize`:@@layout.tablesEditor.section:Section`,
  width: $localize`:@@layout.tablesEditor.width:Width`,
  depth: $localize`:@@layout.tablesEditor.depth:Depth`,
  shape: $localize`:@@layout.tablesEditor.shape:Shape`,
  shapes: {
    square: $localize`:@@layout.tablesEditor.shapes.square:Square`,
    round: $localize`:@@layout.tablesEditor.shapes.round:Round`,
    long: $localize`:@@layout.tablesEditor.shapes.long:Long`,
  },

  table: (label) => $localize`:@@layout.tablesEditor.table:Table ${label}:label:`,
  tableInText: (label) => $localize`:@@layout.tablesEditor.tableInText:table ${label}:label:`,
  change: (label, { one }) =>
    $localize`:@@layout.tablesEditor.change:Change ${one}:one: ${label}:label:`,
  removeNamed: (name) => $localize`:@@layout.tablesEditor.removeNamed:Remove ${name}:name:`,
  duplicate: $localize`:@@layout.tablesEditor.duplicate:Duplicate`,
  turn: $localize`:@@layout.tablesEditor.turn:Turn`,
  remove: $localize`:@@layout.tablesEditor.remove:Remove`,

  floorTitle: (label) => $localize`:@@layout.tablesEditor.floorTitle:Floor ${label}:label:`,
  hint: ({ one }) =>
    $localize`:@@layout.tablesEditor.hint:Select a ${one}:one: to change it. Drag it, or use the arrow keys once it is selected, to move it. Hold Shift, or draw a box, to select several.`,
  floorLength: $localize`:@@layout.tablesEditor.floorLength:Floor length`,
  removeFloor: (label) =>
    $localize`:@@layout.tablesEditor.removeFloor:Remove floor ${label}:label:`,
  askRemoveFloor: (label) =>
    $localize`:@@layout.tablesEditor.askRemoveFloor:Remove floor ${label}:label:?`,
  confirmRemoveFloor: $localize`:@@layout.tablesEditor.confirmRemoveFloor:Remove floor`,

  sectionsOn: (floor) => $localize`:@@layout.tablesEditor.sectionsOn:Sections on ${floor}:floor:`,
  sectionName: (label) =>
    $localize`:@@layout.tablesEditor.sectionName:Section name, now ${label}:label:`,
  newSection: $localize`:@@layout.tablesEditor.newSection:New section name`,
  sectionExample: $localize`:@@layout.tablesEditor.sectionExample:Such as Terrace`,
  spaceSectionExample: $localize`:@@layout.tablesEditor.spaceSectionExample:Such as Garden`,

  entrance: $localize`:@@layout.tablesEditor.entrance:Entrance`,
  firstSection: $localize`:@@layout.tablesEditor.firstSection:Standard section`,
  firstSpaceSection: $localize`:@@layout.tablesEditor.firstSpaceSection:Indoor`,
  newSpace: (count) => $localize`:@@layout.tablesEditor.newSpace:Room ${count}:count:`,
  copyOf: (label, again, max) => {
    const copy = $localize`:@@layout.tablesEditor.copyOf:copy`;
    const end = ` ${copy}${again > 1 ? ` ${again}` : ''}`;
    return label.slice(0, Math.max(1, max - copy.length - 4)) + end;
  },
});
