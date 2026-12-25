import type { LayoutText } from '@byh/layout';

export const outOfServiceEnglish = (): LayoutText['outOfService'] => ({
  empty: $localize`:@@layout.outOfService.empty:Nothing is drawn yet.`,
  floors: $localize`:@@layout.outOfService.floors:Floors`,
  chooseStand: $localize`:@@layout.outOfService.chooseStand:Choose a stand to see its seats below.`,
  allOut: ({ outOfService }) =>
    $localize`:@@layout.outOfService.allOut:All of it is ${outOfService}:outOfService:.`,
  putFloorBack: (floor) =>
    $localize`:@@layout.outOfService.putFloorBack:Put ${floor}:floor: back in service`,
  chosen: (count, { one, many }) =>
    $localize`:@@layout.outOfService.chosen:${count}:count: ${count === 1 ? one : many}:units: chosen`,
  title: $localize`:@@layout.outOfService.title:Take out of service`,
  hint: ({ one }) =>
    $localize`:@@layout.outOfService.hint:Choose every ${one}:one: that is damaged or under repair.`,
  chooseRow: (row) => $localize`:@@layout.outOfService.chooseRow:Choose all of row ${row}:row:`,
  clear: $localize`:@@layout.outOfService.clear:Clear`,
  reason: $localize`:@@layout.outOfService.reason:Reason, for your team only`,
  reasonExample: $localize`:@@layout.outOfService.reasonExample:Such as broken, or being painted`,
  take: $localize`:@@layout.outOfService.take:Take out of service`,
  putBackInService: $localize`:@@layout.outOfService.putBackInService:Put back in service`,
  takeFloor: (floor) => $localize`:@@layout.outOfService.takeFloor:Take all of ${floor}:floor: out`,
  now: $localize`:@@layout.outOfService.now:Out of service now`,
  all: (count, { many }) => $localize`:@@layout.outOfService.all:All ${count}:count: ${many}:many:`,
  group: (count, { one, many }, floor) =>
    `${count} ${count === 1 ? one : many}${floor ? `, ${floor}` : ''}`,
  noReason: $localize`:@@layout.outOfService.noReason:No reason given`,
  putBack: $localize`:@@layout.outOfService.putBack:Put back`,
  putBackLabel: (title, names) =>
    $localize`:@@layout.outOfService.putBackLabel:Put back ${title}:title:, ${names}:names:`,
  allInUse: ({ one }) => $localize`:@@layout.outOfService.allInUse:Every ${one}:one: can be used.`,
});
