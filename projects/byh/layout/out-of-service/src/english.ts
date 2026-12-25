import type { LayoutText } from '@byh/layout';

export const OUT_OF_SERVICE_ENGLISH: LayoutText['outOfService'] = {
  empty: 'Nothing is drawn yet.',
  floors: 'Floors',
  chooseStand: 'Choose a stand to see its seats below.',
  allOut: ({ outOfService }) => `All of it is ${outOfService}.`,
  putFloorBack: (floor) => `Put ${floor} back in service`,
  chosen: (count, { one, many }) => `${count} ${count === 1 ? one : many} chosen`,
  title: 'Take out of service',
  hint: ({ one }) => `Choose every ${one} that is damaged or under repair.`,
  chooseRow: (row) => `Choose all of row ${row}`,
  clear: 'Clear',
  reason: 'Reason, for your team only',
  reasonExample: 'Such as broken, or being painted',
  take: 'Take out of service',
  putBackInService: 'Put back in service',
  takeFloor: (floor) => `Take all of ${floor} out`,
  now: 'Out of service now',
  all: (count, { many }) => `All ${count} ${many}`,
  group: (count, { one, many }, floor) =>
    `${count} ${count === 1 ? one : many}${floor ? `, ${floor}` : ''}`,
  noReason: 'No reason given',
  putBack: 'Put back',
  putBackLabel: (title, names) => `Put back ${title}, ${names}`,
  allInUse: ({ one }) => `Every ${one} can be used.`,
};
