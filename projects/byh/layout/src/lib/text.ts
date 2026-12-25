import {
  type EnvironmentProviders,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';

import type { LayoutWords } from './category';
import type { RowShape, StandRing, UnitShape } from './format';
import type { Edge } from './geometry';

/** What one thing and several things are called, such as "table" and "tables". */
export type Nouns = Pick<LayoutWords, 'one' | 'many'>;

/**
 * Every text of the library, by entry point. A text with a number, a name or a word of the category in it is a
 * function, so that a language can use its own order and plural forms.
 *
 * The words of a category, its landmarks and its templates are settings of that category instead.
 */
export interface LayoutText {
  viewer: {
    loading: string;
    /** `category` is the ID the app asked for. */
    noDesign: (category: string) => string;
    doesNotFit: (category: string) => string;
    /** A newer version of the app saved the drawing. */
    newer: string;
    empty: string;
    failed: string;
    zoom: string;
    zoomIn: string;
    zoomOut: string;
    fit: string;
    /** Tells screen readers about the keyboard. */
    keys: (words: LayoutWords) => string;
    keysWhileEditing: string;
  };

  tables: {
    /** The name of the drawing for screen readers. */
    floor: (label: string) => string;
    /** `label` is empty while a table has no number. `state` is a word of the category, such as "booked". */
    table: (label: string, seats: number, state: string) => string;
    space: (label: string, guests: number, state: string) => string;
    upTo: (guests: number) => string;
    /** For spaces too small for the full words. */
    out: string;
  };

  seats: {
    /** `tier` is empty when the seat has none. */
    seat: (label: string, tier: string, state: string) => string;
  };

  stadium: {
    map: string;
    keys: string;
    closed: string;
    full: string;
    left: (free: number) => string;
    /** The name of a stand where the full one does not fit, such as "B" for "Stand B". */
    short: (label: string) => string;
    /** `category` is empty when the stand has no seats. */
    stand: (label: string, category: string, state: string) => string;
    seats: (seats: number) => string;
    seatsFree: (free: number, seats: number) => string;
  };

  popover: { close: string };

  outOfService: {
    empty: string;
    floors: string;
    chooseStand: string;
    allOut: (words: OutWords) => string;
    putFloorBack: (floor: string) => string;
    chosen: (count: number, words: OutWords) => string;
    title: string;
    hint: (words: OutWords) => string;
    chooseRow: (row: string) => string;
    clear: string;
    reason: string;
    reasonExample: string;
    take: string;
    putBackInService: string;
    takeFloor: (floor: string) => string;
    now: string;
    all: (count: number, words: OutWords) => string;
    /** `floor` is empty when the place has only one. */
    group: (count: number, words: OutWords, floor: string) => string;
    noReason: string;
    putBack: string;
    putBackLabel: (title: string, names: string) => string;
    allInUse: (words: OutWords) => string;
  };

  editor: {
    loading: string;
    noEditor: (category: string) => string;
    doesNotFit: (category: string) => string;
    newer: string;
    failed: string;
    cancel: string;
    /** Asked before a floor with something on it is removed. */
    removesUnits: (count: number, words: Nouns) => string;

    templates: string;
    counts: string;
    tablesFor: (seats: number) => string;
    create: (tables: number) => string;

    undo: string;
    redo: string;
    selectSeveral: string;
    tracePhoto: string;
    removePhoto: string;
    notAPhoto: string;

    selection: string;
    /** What is selected, such as "2 tables and 1 landmark". One of the numbers can be 0. */
    group: (units: number, words: Nouns, landmarks: number) => string;
    selected: (group: string) => string;
    wholeRows: string;
    lineUp: string;
    edges: Record<Edge, string>;
    copy: string;
    copyRows: string;
    different: string;
    section: string;
    rowsTier: string;
    rowsCategory: string;
    enableAll: string;
    disableAll: string;
    removeAll: string;
    clear: string;

    chooseStand: string;
    drawn: (count: number, words: Nouns) => string;
    problems: (count: number) => string;
    noProblems: string;

    /** A seat in the middle of a sentence, such as "seat C12". */
    unit: (label: string, words: Nouns) => string;
    /** The lines of the menu. `name` is written as in the middle of a sentence. */
    edit: (name: string) => string;
    enable: (name: string) => string;
    disable: (name: string) => string;
    removeNamed: (name: string) => string;
    /** Said after something was disabled or enabled. `count` is how many things `name` stands for. */
    nowOut: (name: string, count: number, words: LayoutWords) => string;
    nowInUse: (name: string, count: number, words: LayoutWords) => string;

    label: string;
    width: string;
    depth: string;
    /** The name of the buttons for one item. */
    change: (name: string) => string;
    turn: string;
    remove: string;
    chooseOne: string;
    add: string;
    length: string;
    shorter: string;
    longer: string;
    landmark: string;
  };

  tablesEditor: {
    floors: string;
    floor: string;
    addTable: string;
    addSpace: string;
    addGrid: string;
    /** Several tables of one size, as a choice of what to add. */
    grid: (tables: number, seats: number, shape: UnitShape) => string;
    tablesOn: (floor: string) => string;
    spacesOn: (floor: string) => string;
    noneYet: (words: Nouns) => string;
    phone: (words: Nouns) => string;

    number: string;
    seats: string;
    name: string;
    guests: string;
    section: string;
    width: string;
    depth: string;
    shape: string;
    shapes: Record<'square' | 'round' | 'long', string>;

    /** The title of the popover, and the same in the middle of a sentence. */
    table: (label: string) => string;
    tableInText: (label: string) => string;
    change: (label: string, words: Nouns) => string;
    removeNamed: (name: string) => string;
    duplicate: string;
    turn: string;
    remove: string;

    floorTitle: (label: string) => string;
    hint: (words: Nouns) => string;
    floorLength: string;
    removeFloor: (label: string) => string;
    askRemoveFloor: (label: string) => string;
    confirmRemoveFloor: string;

    sectionsOn: (floor: string) => string;
    sectionName: (label: string) => string;
    newSection: string;
    sectionExample: string;
    spaceSectionExample: string;

    /** Names that new things start with. They are saved in the drawing. */
    entrance: string;
    firstSection: string;
    firstSpaceSection: string;
    newSpace: (count: number) => string;
    /** `again` is 1 for the first copy. Use no more than `max` letters. */
    copyOf: (label: string, again: number, max: number) => string;
  };

  seatsEditor: {
    levels: string;
    level: string;
    levelName: string;
    hint: string;
    removeLevel: string;
    askRemoveLevel: (label: string) => string;
    /** The title of the popover, and the same in the middle of a sentence. */
    row: (row: string) => string;
    rowInText: (row: string) => string;
    changeRow: (row: string) => string;
    removeSeat: (label: string) => string;
    removeRow: (row: string) => string;
    putBack: (removed: number) => string;
    rowExists: (row: string) => string;
    rowLetters: string;

    rowName: string;
    seats: string;
    tier: string;
    category: string;
    noTier: string;
    aisles: string;
    /** No aisle, one in the middle, and one at each side. */
    aisleChoices: readonly [string, string, string];
    shape: string;
    shapes: Record<RowShape, string>;

    rowsIn: (floor: string) => string;
    rowSummary: (seats: number, tier: string) => string;
    noRows: string;
    phone: string;

    addRows: string;
    rows: string;
    seatsInEach: string;
    addSeats: (seats: number) => string;

    tiers: string;
    tiersHint: string;
    tierExample: string;
    categories: string;
    categoriesHint: string;
    categoryExample: string;
    tierName: (label: string) => string;
    newTier: string;
    removeTier: (label: string) => string;
    tierInUse: string;

    /** The name a new level starts with. It is saved in the drawing. `count` is 2 for the first one that is added. */
    newLevel: (count: number) => string;
  };

  stadiumEditor: {
    /** `gate` is empty when the stand has none. */
    summary: (seats: number, gate: string) => string;
    copyStand: string;
    emptyStand: string;
    name: string;
    gate: string;
    ring: string;
    rings: Record<StandRing, string>;
    category: string;
    different: string;
    change: (label: string) => string;
    move: string;
    anticlockwise: string;
    clockwise: string;
    removeStand: string;
    removeNamed: (label: string) => string;
    askRemoveStand: (label: string) => string;
    hint: string;
    /** Names that new things start with. They are saved in the drawing. */
    newStand: (letter: string) => string;
    pitch: string;
  };

  /** What `checkLayout` finds. */
  checks: {
    noTables: string;
    noSpaces: string;
    noRows: string;
    tooManyTables: (floor: string, most: number) => string;
    tooManySpaces: (floor: string, most: number) => string;
    tooManySeats: (floor: string, most: number) => string;
    /** At the start of a sentence, and in the middle of one. `label` is empty while a table has no number. */
    table: (label: string) => string;
    tableInText: (label: string) => string;
    space: (label: string) => string;
    landmark: (label: string) => string;
    landmarkInText: (label: string) => string;
    noNumber: string;
    noName: string;
    /** From here on, `name` is the text of `table` or `space`. */
    tooLong: (name: string, most: number) => string;
    numberTwice: (name: string) => string;
    nameTwice: (name: string) => string;
    noSeats: (name: string) => string;
    noCapacity: (name: string) => string;
    noSection: (name: string) => string;
    outside: (name: string) => string;
    overlaps: (name: string, other: string) => string;

    tooManyStands: (most: number, stands: number) => string;
    standTwice: (stand: string) => string;
    emptyStand: (stand: string) => string;
    /** Adds the stand to a message about one of its rows. */
    inStand: (stand: string, message: string) => string;
    rowTwice: (row: string) => string;
    rowNoTier: (row: string) => string;
    rowOutside: (row: string) => string;
    rowOverlaps: (row: string, landmark: string) => string;
    rowsOverlap: (row: string, other: string) => string;
    seatsOverlap: (row: string) => string;
  };
}

/** What a category calls its units, and that they cannot be used. */
export type OutWords = Pick<LayoutWords, 'one' | 'many' | 'outOfService'>;

/** The texts to replace. Anything left out stays as it is. */
export type LayoutTextChanges = { [Group in keyof LayoutText]?: Partial<LayoutText[Group]> };

const LAYOUT_TEXT = new InjectionToken<LayoutTextChanges>('byh layout text');

/**
 * Changes the wording of the library in this app. Translations come from `@angular/localize` instead, see the README.
 * Pass the texts, or a function that chooses them. The function can use `inject`, for
 * example for `LOCALE_ID`, and runs once.
 */
export const provideLayoutText = (
  text: LayoutTextChanges | (() => LayoutTextChanges),
): EnvironmentProviders =>
  makeEnvironmentProviders([
    typeof text === 'function'
      ? { provide: LAYOUT_TEXT, useFactory: text }
      : { provide: LAYOUT_TEXT, useValue: text },
  ]);

/**
 * The texts of one group, for a component. The English ones are next to it, so that guests do not download them all. They are
 * a function, so that translations can be loaded before the first one is read.
 */
export const layoutText = <Group extends keyof LayoutText>(
  group: Group,
  english: () => LayoutText[Group],
): LayoutText[Group] => ({ ...english(), ...inject(LAYOUT_TEXT, { optional: true })?.[group] });
