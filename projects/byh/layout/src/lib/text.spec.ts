import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { clearTranslations, loadTranslations } from '@angular/localize';
import {
  ALL_IN_SERVICE,
  type Layout,
  type LayoutCategory,
  type LayoutText,
  type LayoutTextChanges,
  type OutOfService,
  allUnits,
  checkLayout,
  checksEnglish,
  provideLayoutText,
  provideLayouts,
  withOverrides,
} from '@byh/layout';
import { cinema, hallSpaces, restaurant, stadium } from '@byh/layout/categories';
import { LayoutEditor } from '@byh/layout/editor';
import { OutOfServiceEditor } from '@byh/layout/out-of-service';
import { LayoutViewer } from '@byh/layout/viewer';

import hindi from '../../locales/hi.json';
import malayalam from '../../locales/ml.json';
import { editorEnglish } from '../../editor/src/english';
import { outOfServiceEnglish } from '../../out-of-service/src/english';
import { seatsEditorEnglish } from '../../seats/edit/src/english';
import { seatsEnglish } from '../../seats/src/english';
import { stadiumEditorEnglish } from '../../stadium/edit/src/english';
import { stadiumEnglish } from '../../stadium/src/english';
import { tablesEditorEnglish } from '../../tables/edit/src/english';
import { tablesEnglish } from '../../tables/src/english';
import { viewerEnglish } from '../../viewer/src/english';

const ENGLISH: LayoutText = {
  viewer: viewerEnglish(),
  tables: tablesEnglish(),
  seats: seatsEnglish(),
  stadium: stadiumEnglish(),
  popover: { close: 'Close' },
  outOfService: outOfServiceEnglish(),
  editor: editorEnglish(),
  tablesEditor: tablesEditorEnglish(),
  seatsEditor: seatsEditorEnglish(),
  stadiumEditor: stadiumEditorEnglish(),
  checks: checksEnglish(),
};

/** A made-up language: every text of the library in brackets, so that one it forgot stands out. */
const inBrackets = (value: unknown): any => {
  if (typeof value === 'string') return `[${value}]`;
  if (typeof value === 'function') return (...args: unknown[]) => `[${value(...args)}]`;
  if (Array.isArray(value)) return value.map(inBrackets);
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, inBrackets(v)]));
};

/** The names in a drawing are data, so they are made of digits, which the test does not look at. */
const nameless = (layout: Layout): Layout => {
  const copy = structuredClone(layout);
  copy.floors.forEach((f, i) => {
    f.label = `${i + 1}`;
    for (const x of [...f.sections, ...f.landmarks]) x.label = '0';
    if (layout.viewType === 'spacePlan') f.units.forEach((u, n) => (u.label = `${n + 1}`));
  });
  return copy;
};

const translated = (category: LayoutCategory): LayoutCategory =>
  withOverrides(category, {
    words: {
      one: '[one]',
      many: '[many]',
      status: { available: '[free]', selected: '[on]', booked: '[sold]', closed: '[shut]' },
      outOfService: '[out]',
    },
    landmarks: category.landmarks.map((l) => ({ ...l, label: '[landmark]' })),
    templates: category.templates.map((t) => ({ ...t, name: '[name]', hint: '[hint]' })),
  });

@Component({
  imports: [LayoutEditor, LayoutViewer, OutOfServiceEditor],
  template: `
    <byh-layout-editor [category]="category()" [(layout)]="layout" [(outOfService)]="out" />
    @if (layout(); as l) {
      <byh-layout-viewer [category]="category()" [layout]="l" [statuses]="{}" />
      <byh-out-of-service [category]="category()" [layout]="l" [(outOfService)]="out" />
    }
  `,
})
class Host {
  readonly category = signal('');
  readonly layout = signal<Layout | null>(null);
  readonly out = signal<OutOfService>(ALL_IN_SERVICE);
}

const CATEGORIES = [restaurant(), hallSpaces(), cinema(), stadium()].map(translated);

describe('provideLayoutText', () => {
  beforeEach(() => {
    // The test page has no native dialogs.
    HTMLDialogElement.prototype.show ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
  });

  let fixture: ComponentFixture<Host>;
  const page = (): HTMLElement => fixture.nativeElement;

  const start = (text: LayoutTextChanges | (() => LayoutTextChanges)) => {
    TestBed.configureTestingModule({
      providers: [provideLayouts(...CATEGORIES), provideLayoutText(text)],
    });
    fixture = TestBed.createComponent(Host);
  };
  const settle = async () => {
    for (let i = 0; i < 10; i++) {
      await fixture.whenStable();
      await new Promise((done) => setTimeout(done, 5));
    }
  };

  /** What people read or hear that is not in brackets. Letters of rows are data. */
  const english = (): string[] => {
    const found: string[] = [];
    const look = (text: string | null) => {
      let rest = text ?? '';
      for (let before = ''; before !== rest;) {
        before = rest;
        rest = rest.replace(/\[[^[\]]*\]/g, '');
      }
      if (/[a-z]{2}/i.test(rest)) found.push(text!.trim());
    };
    for (const element of page().querySelectorAll('*')) {
      for (const name of ['aria-label', 'aria-description', 'placeholder', 'title', 'alt'])
        look(element.getAttribute(name));
      for (const node of element.childNodes)
        if (node.nodeType === Node.TEXT_NODE) look(node.textContent);
    }
    return found;
  };

  const rightClick = (selector: string) => {
    const at = { bubbles: true, button: 2, clientX: 5, clientY: 5 };
    page().querySelector(selector)!.dispatchEvent(new MouseEvent('contextmenu', at));
  };
  const enter = (selector: string, shiftKey = false) =>
    page()
      .querySelector(selector)!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey, bubbles: true }));

  it.each(CATEGORIES.map((c) => [c.id, c] as const))(
    'leaves nothing in English for %s',
    async (id, category) => {
      start(inBrackets(ENGLISH));
      const host = fixture.componentInstance;
      host.category.set(id);
      await settle();
      expect(page().textContent).toContain('[Start with a template]');
      expect(english()).toEqual([]);

      const layout = category.templates
        .map((t) => t.build('x'))
        .find((l) => l.floors[0].units.length > 2)!;
      host.layout.set(nameless(layout));
      const [first, second] = layout.floors[0].units;
      host.out.set({ units: { [second.unitId]: '' }, floors: {} });
      await settle();
      const canvas = '.lv-canvas .unit';
      expect(page().querySelectorAll(canvas).length).toBeGreaterThan(2);
      expect(english()).toEqual([]);

      enter(canvas);
      await settle();
      expect(page().querySelector('byh-layout-popover')).toBeTruthy();
      expect(english()).toEqual([]);

      rightClick(canvas);
      await settle();
      expect(page().querySelector('byh-context-menu')).toBeTruthy();
      expect(english()).toEqual([]);

      enter(`.lv-canvas .unit[data-item="${layout.floors[0].units[2].unitId}"]`, true);
      await settle();
      expect(page().querySelector('.lv-group')).toBeTruthy();
      expect(english()).toEqual([]);

      // A drawing with everything wrong that the checks can find in one place.
      host.layout.update((l) => {
        const next = structuredClone(l!);
        const a = next.floors[0].units.find((u) => u.unitId === first.unitId)!;
        Object.assign(a, { x: -1, sectionId: 'gone', seats: 0, ...(a.row ? {} : { label: '' }) });
        const [, , c, d] = next.floors[0].units;
        if (d) Object.assign(d, { x: c.x, y: c.y, label: c.label });
        return next;
      });
      await settle();
      expect(page().querySelectorAll('.lv-problems li').length).toBeGreaterThan(2);
      expect(english()).toEqual([]);
    },
  );

  describe.each([
    ['hi', hindi.translations],
    ['ml', malayalam.translations],
  ])('in %s', (_, translations) => {
    beforeEach(() => loadTranslations(translations));
    afterEach(() => clearTranslations());

    /** Names of keys, files and price tiers that stay in Latin letters. */
    const KEPT = /\b(Shift|Enter|Escape|JPG|PNG|VIP)\b/g;

    it.each([restaurant, hallSpaces, cinema, stadium].map((c) => [c.name, c] as const))(
      'has every text of %s',
      async (_, make) => {
        const category = make();
        TestBed.configureTestingModule({ providers: [provideLayouts(make)] });
        fixture = TestBed.createComponent(Host);
        const host = fixture.componentInstance;
        host.category.set(category.id);
        await settle();
        const left = () => english().filter((t) => /[a-z]{2}/i.test(t.replace(KEPT, '')));
        expect(left()).toEqual([]);

        for (const t of category.templates) {
          const layout = t.build('x');
          host.layout.set(layout);
          host.out.set(ALL_IN_SERVICE);
          await settle();
          expect(left(), t.id).toEqual([]);
          if (allUnits(layout).length) expect(checkLayout(layout), t.id).toEqual([]);
        }
      },
    );
  });

  it('keeps the English for what is left out, and asks a function once', async () => {
    let asked = 0;
    start(() => {
      asked++;
      return { editor: { undo: 'Rückgängig' } };
    });
    fixture.componentInstance.category.set('cinema');
    fixture.componentInstance.layout.set(cinema().templates.at(-1)!.build('x'));
    await settle();
    expect(page().querySelector('[aria-label="Rückgängig"]')).toBeTruthy();
    expect(page().querySelector('[aria-label="Redo"]')).toBeTruthy();
    expect(asked).toBe(1);
  });
});
