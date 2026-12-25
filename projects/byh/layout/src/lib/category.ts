import {
  type EnvironmentProviders,
  Injectable,
  InjectionToken,
  type Type,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';

import type { LayoutLimits } from './checks';
import type { Layout, UnitStatus, ViewType } from './format';
import type { LandmarkChoice } from './geometry';

/** A ready-made drawing to start from. */
export interface LayoutTemplate {
  id: string;
  name: string;
  hint: string;
  build: (idPrefix: string) => Layout;
}

/** The words a category uses on screen and for screen readers. */
export interface LayoutWords {
  /** One thing guests book, such as "table". */
  one: string;
  many: string;
  status: Record<UnitStatus, string>;
  /** For what is broken or under repair. */
  outOfService: string;
}

/** What a stadium is drawn with in the middle. */
export type Pitch = 'cricket' | 'field';

/** A way of drawing layouts. Several categories can share one, and it is downloaded when first used. */
export interface LayoutDesign {
  id: string;
  /** The component that draws it. It reads what to draw from `LAYOUT_VIEW`. */
  view: () => Promise<Type<unknown>>;
  /** The component with its editing tools. It works on `LAYOUT_EDITING`, and guests never download it. */
  edit?: () => Promise<Type<unknown>>;
}

/** The optional tools of the editor. */
export interface LayoutFeatures {
  /** Floors or levels can be added. A stadium always has its stands. */
  floors: boolean;
  /** A photo of the place can be shown under the drawing, to trace over. */
  trace: boolean;
}

/** How many tables of one size a partner has. */
export interface TableCount {
  seats: number;
  count: number;
}

/** Everything the viewer and the editor need to know about one kind of place. */
export interface LayoutCategory {
  id: string;
  /** The kind of drawing this category saves. */
  viewType: ViewType;
  design: LayoutDesign;
  words: LayoutWords;
  limits: LayoutLimits;
  landmarks: readonly LandmarkChoice[];
  templates: readonly LayoutTemplate[];
  /** Draws a first layout from the number of tables of each size. The editor asks for them if this is set. */
  fromCounts?: (idPrefix: string, counts: TableCount[]) => Layout;
  features: LayoutFeatures;
  /** Stadiums only. */
  pitch: Pitch;
}

/** The settings of a category to replace. Anything left out keeps its value. */
export interface LayoutOverrides extends Partial<
  Omit<LayoutCategory, 'words' | 'limits' | 'features'>
> {
  words?: Partial<Omit<LayoutWords, 'status'>> & { status?: Partial<LayoutWords['status']> };
  limits?: Partial<LayoutLimits>;
  features?: Partial<LayoutFeatures>;
}

export const withOverrides = (base: LayoutCategory, changes: LayoutOverrides): LayoutCategory => ({
  ...base,
  ...changes,
  words: {
    ...base.words,
    ...changes.words,
    status: { ...base.words.status, ...changes.words?.status },
  },
  limits: { ...base.limits, ...changes.limits },
  features: { ...base.features, ...changes.features },
});

const CATEGORIES = new InjectionToken<readonly LayoutCategory[]>('byh layout categories');

/** Lists the categories an app can show. */
export const provideLayouts = (
  ...categories: (LayoutCategory | (() => LayoutCategory))[]
): EnvironmentProviders =>
  makeEnvironmentProviders([
    {
      provide: CATEGORIES,
      useFactory: () => categories.map((c) => (typeof c === 'function' ? c() : c)),
    },
  ]);

/** The categories the app listed with `provideLayouts`. */
@Injectable({ providedIn: 'root' })
export class LayoutCategories {
  readonly all = inject(CATEGORIES, { optional: true }) ?? [];

  get(id: string): LayoutCategory | undefined {
    return this.all.find((c) => c.id === id);
  }
}
