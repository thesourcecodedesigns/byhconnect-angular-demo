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
}

/** What a stadium is drawn with in the middle. */
export type Pitch = 'cricket' | 'field';

/** A way of drawing layouts. Several categories can share one, and it is downloaded when first used. */
export interface LayoutDesign {
  id: string;
  /** The component that draws it. It reads what to draw from `LAYOUT_VIEW`. */
  view: () => Promise<Type<unknown>>;
}

/** Everything the viewer needs to know about one kind of place. */
export interface LayoutCategory {
  id: string;
  /** The kind of drawing this category saves. */
  viewType: ViewType;
  design: LayoutDesign;
  words: LayoutWords;
  limits: LayoutLimits;
  landmarks: readonly LandmarkChoice[];
  templates: readonly LayoutTemplate[];
  /** Stadiums only. */
  pitch: Pitch;
}

/** The settings of a category to replace. Anything left out keeps its value. */
export interface LayoutOverrides extends Partial<Omit<LayoutCategory, 'words' | 'limits'>> {
  words?: Partial<Omit<LayoutWords, 'status'>> & { status?: Partial<LayoutWords['status']> };
  limits?: Partial<LayoutLimits>;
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
});

const CATEGORIES = new InjectionToken<readonly LayoutCategory[]>('byh layout categories');

/** Lists the categories an app can show. */
export const provideLayouts = (...categories: LayoutCategory[]): EnvironmentProviders =>
  makeEnvironmentProviders([{ provide: CATEGORIES, useValue: categories }]);

/** The categories the app listed with `provideLayouts`. */
@Injectable({ providedIn: 'root' })
export class LayoutCategories {
  readonly all = inject(CATEGORIES, { optional: true }) ?? [];

  get(id: string): LayoutCategory | undefined {
    return this.all.find((c) => c.id === id);
  }
}
