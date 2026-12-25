import type { LayoutText } from '@byh/layout';

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** For a name at the start of a sentence. */
const upper = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export const EDITOR_ENGLISH: LayoutText['editor'] = {
  loading: 'Loading the editor',
  noEditor: (category) => `There is no layout editor for “${category}”.`,
  doesNotFit: (category) => `This layout does not fit “${category}”.`,
  newer: 'This layout was saved by a newer version of the app. Open this page again to update it.',
  failed: 'The editor could not be loaded. Check your connection, then open this page again.',
  cancel: 'Cancel',
  removesUnits: (n, { one, many }) =>
    `Its ${n === 1 ? `one ${one} is` : `${n} ${many} are`} removed. You can undo this.`,

  templates: 'Start with a template',
  counts: 'Or tell us what you have',
  tablesFor: (seats) => `Tables that seat ${seats}`,
  create: (tables) => `Create plan with ${count(tables, 'table', 'tables')}`,

  undo: 'Undo',
  redo: 'Redo',
  selectSeveral: 'Select several',
  tracePhoto: 'Trace a photo',
  removePhoto: 'Remove photo',
  notAPhoto: 'Choose a photo, such as a JPG or PNG file.',

  selection: 'Selection',
  group: (units, { one, many }, landmarks) =>
    [
      ...(units ? [count(units, one, many)] : []),
      ...(landmarks ? [count(landmarks, 'landmark', 'landmarks')] : []),
    ].join(' and '),
  selected: (group) => `${group} selected`,
  wholeRows: 'Select whole rows',
  lineUp: 'Line up',
  edges: { left: 'Left edges', right: 'Right edges', top: 'Top edges', bottom: 'Bottom edges' },
  copy: 'Copy',
  copyRows: 'Copy rows',
  different: 'Different',
  section: 'Section',
  rowsTier: 'Tier of rows',
  rowsCategory: 'Category of rows',
  enableAll: 'Enable all',
  disableAll: 'Disable all',
  removeAll: 'Remove all',
  clear: 'Clear',

  chooseStand: 'Choose a stand to draw its seats below.',
  drawn: (n, { one, many }) => `${count(n, one, many)} drawn.`,
  problems: (n) => `${count(n, 'thing', 'things')} to fix`,
  noProblems: 'The layout passes every check.',

  unit: (label, { one }) => `${one} ${label}`,
  edit: (name) => `Edit ${name}`,
  enable: (name) => `Enable ${name}`,
  disable: (name) => `Disable ${name}`,
  removeNamed: (name) => `Remove ${name}`,
  nowOut: (name, n, { outOfService }) =>
    `${upper(name)} ${n === 1 ? 'is' : 'are'} ${outOfService}. This counts at once.`,
  nowInUse: (name, n) =>
    `${upper(name)} ${n === 1 ? 'is' : 'are'} in use again. This counts at once.`,

  label: 'Label',
  width: 'Width',
  depth: 'Depth',
  change: (name) => `Change ${name}`,
  turn: 'Turn',
  remove: 'Remove',
  chooseOne: 'Choose one',
  add: 'Add',
  length: 'Length',
  shorter: 'Shorter',
  longer: 'Longer',
  landmark: 'Landmark',
};
