import type { LandmarkKind, Layout, RowShape, StandRing, UnitShape, ViewType } from './format';

/**
 * Turns a drawing of one version into the next: the first step makes version 2 from version 1, and so on. A step
 * gets a copy it may change, and must leave alone what it does not know. Add one, and a test with an old drawing,
 * whenever an app from before the change would draw a new layout wrongly.
 */
const UPGRADES: readonly UpgradeStep[] = [];

export type UpgradeStep = (old: Record<string, unknown>) => Record<string, unknown>;

/** The version of the format this library draws and saves. */
export const LAYOUT_VERSION = 1 satisfies Layout['schemaVersion'];

export type ReadLayout =
  | {
      ok: true;
      layout: Layout;
      /** It was saved in an older version. Save it again to skip the upgrade next time. */
      upgraded: boolean;
    }
  | {
      ok: false;
      /** `newer`: saved by a newer app, so this one must be reloaded or updated. */
      reason: 'newer' | 'damaged';
      /** The first value that is wrong, such as `floors[0].units[3].x`. For the log, not for the screen. */
      at: string;
    };

const VIEW_TYPES: Record<ViewType, true> = { tablePlan: true, spacePlan: true, seatMap: true };
const UNIT_SHAPES: Record<UnitShape, true> = {
  square: true,
  round: true,
  long: true,
  space: true,
  seat: true,
};
const LANDMARK_KINDS: Record<LandmarkKind, true> = {
  pool: true,
  entrance: true,
  bar: true,
  stage: true,
  kitchen: true,
  window: true,
  restroom: true,
  lobby: true,
};
const ROW_SHAPES: Record<RowShape, true> = {
  straight: true,
  gentle: true,
  strong: true,
  angled: true,
};
const RINGS: Record<StandRing, true> = { lower: true, upper: true };

type Fields = Record<string, unknown>;

/** Carries where the wrong value is. */
class Damage extends Error {}

const need = (fine: boolean, at: string): void => {
  if (!fine) throw new Damage(at);
};

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fieldsOf = (value: unknown, at: string): Fields => {
  if (!isObject(value)) throw new Damage(at);
  return value;
};

const each = (value: unknown, at: string, check: (item: Fields, at: string) => void): void => {
  if (!Array.isArray(value)) throw new Damage(at);
  value.forEach((item, i) => check(fieldsOf(item, `${at}[${i}]`), `${at}[${i}]`));
};

const text = (o: Fields, key: string, at: string): void =>
  need(typeof o[key] === 'string', `${at}.${key}`);

const oneOf = (known: Record<string, true>, o: Fields, key: string, at: string): void =>
  need(typeof o[key] === 'string' && Object.hasOwn(known, o[key]), `${at}.${key}`);

const number = (o: Fields, key: string, at: string, more = -Infinity): void =>
  need(Number.isFinite(o[key]) && (o[key] as number) > more, `${at}.${key}`);

const newId = (used: Set<unknown>, o: Fields, key: string, at: string): void => {
  need(typeof o[key] === 'string' && o[key] !== '' && !used.has(o[key]), `${at}.${key}`);
  used.add(o[key]);
};

const checkBox = (box: Fields, at: string): void => {
  number(box, 'x', at);
  number(box, 'y', at);
  number(box, 'w', at, 0);
  number(box, 'h', at, 0);
};

/** Only what would break a drawing or a booking. What a partner can still correct is for `checkLayout`. */
const checkFields = (layout: Fields): void => {
  need(
    typeof layout['viewType'] === 'string' && Object.hasOwn(VIEW_TYPES, layout['viewType']),
    'viewType',
  );
  const floorIds = new Set<unknown>();
  // Bookings and statuses name a unit by its ID alone, so two floors cannot share one.
  const unitIds = new Set<unknown>();
  each(layout['floors'], 'floors', (floor, at) => {
    newId(floorIds, floor, 'id', at);
    text(floor, 'label', at);
    number(floor, 'width', at, 0);
    number(floor, 'height', at, 0);
    if (floor['rowShape'] !== undefined) oneOf(ROW_SHAPES, floor, 'rowShape', at);
    if (floor['stand'] !== undefined) {
      const stand = fieldsOf(floor['stand'], `${at}.stand`);
      oneOf(RINGS, stand, 'ring', `${at}.stand`);
      text(stand, 'gate', `${at}.stand`);
    }
    const sectionIds = new Set<unknown>();
    each(floor['sections'], `${at}.sections`, (section, where) => {
      newId(sectionIds, section, 'id', where);
      text(section, 'label', where);
    });
    const landmarkIds = new Set<unknown>();
    each(floor['landmarks'], `${at}.landmarks`, (landmark, where) => {
      newId(landmarkIds, landmark, 'id', where);
      oneOf(LANDMARK_KINDS, landmark, 'kind', where);
      text(landmark, 'label', where);
      checkBox(landmark, where);
    });
    each(floor['units'], `${at}.units`, (unit, where) => {
      newId(unitIds, unit, 'unitId', where);
      text(unit, 'label', where);
      text(unit, 'sectionId', where);
      oneOf(UNIT_SHAPES, unit, 'shape', where);
      number(unit, 'seats', where);
      need(unit['rotation'] === 0 || unit['rotation'] === 90, `${where}.rotation`);
      if (unit['row'] !== undefined) text(unit, 'row', where);
      checkBox(unit, where);
    });
  });
};

/** `readLayout` with other upgrade steps, for tests. */
export const readLayoutWith = (saved: unknown, upgrades: readonly UpgradeStep[]): ReadLayout => {
  const newest = upgrades.length + 1;
  try {
    let layout = fieldsOf(saved, 'layout');
    const version = layout['schemaVersion'];
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
      throw new Damage('schemaVersion');
    if (version > newest) return { ok: false, reason: 'newer', at: 'schemaVersion' };
    if (version < newest) {
      layout = structuredClone(layout);
      for (let from = version; from < newest; from++)
        layout = { ...upgrades[from - 1](layout), schemaVersion: from + 1 };
    }
    checkFields(layout);
    return { ok: true, layout: layout as unknown as Layout, upgraded: version < newest };
  } catch (error) {
    // A step can stumble over a damaged drawing before it is checked.
    return {
      ok: false,
      reason: 'damaged',
      at: error instanceof Damage ? error.message : 'schemaVersion',
    };
  }
};

/**
 * Checks a drawing that was saved or sent, and upgrades it from an older version. Use it wherever a drawing comes
 * into the app. Fields it does not know stay, so an app can keep its own.
 */
export const readLayout = (saved: unknown): ReadLayout => readLayoutWith(saved, UPGRADES);
