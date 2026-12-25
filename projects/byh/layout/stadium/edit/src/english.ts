import type { LayoutText } from '@byh/layout';

export const STADIUM_EDITOR_ENGLISH: LayoutText['stadiumEditor'] = {
  summary: (seats, gate) =>
    `${seats} ${seats === 1 ? 'seat' : 'seats'}${gate ? `, Gate ${gate}` : ''}`,
  copyStand: 'Copy stand',
  emptyStand: 'Empty stand',
  name: 'Stand name',
  gate: 'Gate',
  ring: 'Tier',
  rings: { lower: 'Lower', upper: 'Upper' },
  category: 'Ticket category of all rows',
  different: 'Different rows',
  change: (label) => `Change ${label}`,
  move: 'Move around the ground',
  anticlockwise: 'Move anticlockwise',
  clockwise: 'Move clockwise',
  removeStand: 'Remove stand',
  removeNamed: (label) => `Remove ${label}`,
  askRemoveStand: (label) => `Remove ${label}?`,
  hint: 'Choose the stand above to change its name, gate and category. Select a seat to change its row. Drag a row, or use the arrow keys once a seat is selected, to move it. Hold Shift, or draw a box, to select several seats.',
  newStand: (letter) => `Stand ${letter}`,
  pitch: 'Pitch',
};
