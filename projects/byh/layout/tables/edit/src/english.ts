import type { LayoutText } from '@byh/layout';

export const TABLES_EDITOR_ENGLISH: LayoutText['tablesEditor'] = {
  floors: 'Floors',
  floor: 'Floor',
  addTable: 'Table',
  addSpace: 'Space',
  addGrid: 'Grid of tables',
  grid: (tables, seats, shape) =>
    `${tables} ${shape === 'square' ? '' : `${shape} `}tables for ${seats}`,
  tablesOn: (floor) => `Tables on ${floor}`,
  spacesOn: (floor) => `Spaces on ${floor}`,
  noneYet: ({ many }) => `No ${many} on this floor yet.`,
  phone: ({ many }) => `Open this page on a tablet or computer to drag ${many} around the floor.`,

  number: 'Number',
  seats: 'Seats',
  name: 'Name',
  guests: 'Guests',
  section: 'Section',
  width: 'Width',
  depth: 'Depth',
  shape: 'Shape',
  shapes: { square: 'Square', round: 'Round', long: 'Long' },

  table: (label) => `Table ${label}`,
  tableInText: (label) => `table ${label}`,
  change: (label, { one }) => `Change ${one} ${label}`,
  removeNamed: (name) => `Remove ${name}`,
  duplicate: 'Duplicate',
  turn: 'Turn',
  remove: 'Remove',

  floorTitle: (label) => `Floor ${label}`,
  hint: ({ one }) =>
    `Select a ${one} to change it. Drag it, or use the arrow keys once it is selected, to move it. Hold Shift, or draw a box, to select several.`,
  floorLength: 'Floor length',
  removeFloor: (label) => `Remove floor ${label}`,
  askRemoveFloor: (label) => `Remove floor ${label}?`,
  confirmRemoveFloor: 'Remove floor',

  sectionsOn: (floor) => `Sections on ${floor}`,
  sectionName: (label) => `Section name, now ${label}`,
  newSection: 'New section name',
  sectionExample: 'Such as Terrace',
  spaceSectionExample: 'Such as Garden',

  entrance: 'Entrance',
  firstSection: 'Standard section',
  firstSpaceSection: 'Indoor',
  newSpace: (count) => `Room ${count}`,
  copyOf: (label, again, max) =>
    `${label.slice(0, Math.max(1, max - 8))} copy${again > 1 ? ` ${again}` : ''}`,
};
