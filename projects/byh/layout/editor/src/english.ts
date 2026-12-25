import type { LayoutText } from '@byh/layout';

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** For a name at the start of a sentence. */
const upper = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export const editorEnglish = (): LayoutText['editor'] => ({
  loading: $localize`:@@layout.editor.loading:Loading the editor`,
  noEditor: (category) =>
    $localize`:@@layout.editor.noEditor:There is no layout editor for “${category}:category:”.`,
  doesNotFit: (category) =>
    $localize`:@@layout.editor.doesNotFit:This layout does not fit “${category}:category:”.`,
  newer: $localize`:@@layout.editor.newer:This layout was saved by a newer version of the app. Open this page again to update it.`,
  failed: $localize`:@@layout.editor.failed:The editor could not be loaded. Check your connection, then open this page again.`,
  cancel: $localize`:@@layout.editor.cancel:Cancel`,
  removesUnits: (n, { one, many }) =>
    n === 1
      ? $localize`:@@layout.editor.removesUnits.one:Its one ${one}:one: is removed. You can undo this.`
      : $localize`:@@layout.editor.removesUnits.many:Its ${n}:count: ${many}:many: are removed. You can undo this.`,

  templates: $localize`:@@layout.editor.templates:Start with a template`,
  counts: $localize`:@@layout.editor.counts:Or tell us what you have`,
  tablesFor: (seats) => $localize`:@@layout.editor.tablesFor:Tables that seat ${seats}:seats:`,
  create: (tables) =>
    tables === 1
      ? $localize`:@@layout.editor.create.one:Create plan with 1 table`
      : $localize`:@@layout.editor.create.many:Create plan with ${tables}:tables: tables`,

  undo: $localize`:@@layout.editor.undo:Undo`,
  redo: $localize`:@@layout.editor.redo:Redo`,
  selectSeveral: $localize`:@@layout.editor.selectSeveral:Select several`,
  tracePhoto: $localize`:@@layout.editor.tracePhoto:Trace a photo`,
  removePhoto: $localize`:@@layout.editor.removePhoto:Remove photo`,
  notAPhoto: $localize`:@@layout.editor.notAPhoto:Choose a photo, such as a JPG or PNG file.`,

  selection: $localize`:@@layout.editor.selection:Selection`,
  group: (n, { one, many }, m) => {
    const units = count(n, one, many);
    const landmarks =
      m === 1
        ? $localize`:@@layout.editor.landmarks.one:1 landmark`
        : $localize`:@@layout.editor.landmarks.many:${m}:count: landmarks`;
    if (!m) return n ? units : '';
    return n
      ? $localize`:@@layout.editor.group.both:${units}:units: and ${landmarks}:landmarks:`
      : landmarks;
  },
  selected: (group) => $localize`:@@layout.editor.selected:${group}:group: selected`,
  wholeRows: $localize`:@@layout.editor.wholeRows:Select whole rows`,
  lineUp: $localize`:@@layout.editor.lineUp:Line up`,
  edges: {
    left: $localize`:@@layout.editor.edges.left:Left edges`,
    right: $localize`:@@layout.editor.edges.right:Right edges`,
    top: $localize`:@@layout.editor.edges.top:Top edges`,
    bottom: $localize`:@@layout.editor.edges.bottom:Bottom edges`,
  },
  copy: $localize`:@@layout.editor.copy:Copy`,
  copyRows: $localize`:@@layout.editor.copyRows:Copy rows`,
  different: $localize`:@@layout.editor.different:Different`,
  section: $localize`:@@layout.editor.section:Section`,
  rowsTier: $localize`:@@layout.editor.rowsTier:Tier of rows`,
  rowsCategory: $localize`:@@layout.editor.rowsCategory:Category of rows`,
  enableAll: $localize`:@@layout.editor.enableAll:Enable all`,
  disableAll: $localize`:@@layout.editor.disableAll:Disable all`,
  removeAll: $localize`:@@layout.editor.removeAll:Remove all`,
  clear: $localize`:@@layout.editor.clear:Clear`,

  chooseStand: $localize`:@@layout.editor.chooseStand:Choose a stand to draw its seats below.`,
  drawn: (n, { one, many }) =>
    $localize`:@@layout.editor.drawn:${count(n, one, many)}:units: drawn.`,
  problems: (n) =>
    n === 1
      ? $localize`:@@layout.editor.problems.one:1 thing to fix`
      : $localize`:@@layout.editor.problems.many:${n}:count: things to fix`,
  noProblems: $localize`:@@layout.editor.noProblems:The layout passes every check.`,

  unit: (label, { one }) => `${one} ${label}`,
  edit: (name) => $localize`:@@layout.editor.edit:Edit ${name}:name:`,
  enable: (name) => $localize`:@@layout.editor.enable:Enable ${name}:name:`,
  disable: (name) => $localize`:@@layout.editor.disable:Disable ${name}:name:`,
  removeNamed: (name) => $localize`:@@layout.editor.removeNamed:Remove ${name}:name:`,
  nowOut: (name, n, { outOfService }) =>
    n === 1
      ? $localize`:@@layout.editor.nowOut.one:${upper(name)}:name: is ${outOfService}:outOfService:. This counts at once.`
      : $localize`:@@layout.editor.nowOut.many:${upper(name)}:name: are ${outOfService}:outOfService:. This counts at once.`,
  nowInUse: (name, n) =>
    n === 1
      ? $localize`:@@layout.editor.nowInUse.one:${upper(name)}:name: is in use again. This counts at once.`
      : $localize`:@@layout.editor.nowInUse.many:${upper(name)}:name: are in use again. This counts at once.`,

  label: $localize`:@@layout.editor.label:Label`,
  width: $localize`:@@layout.editor.width:Width`,
  depth: $localize`:@@layout.editor.depth:Depth`,
  change: (name) => $localize`:@@layout.editor.change:Change ${name}:name:`,
  turn: $localize`:@@layout.editor.turn:Turn`,
  remove: $localize`:@@layout.editor.remove:Remove`,
  chooseOne: $localize`:@@layout.editor.chooseOne:Choose one`,
  add: $localize`:@@layout.editor.add:Add`,
  length: $localize`:@@layout.editor.length:Length`,
  shorter: $localize`:@@layout.editor.shorter:Shorter`,
  longer: $localize`:@@layout.editor.longer:Longer`,
  landmark: $localize`:@@layout.editor.landmark:Landmark`,
});
