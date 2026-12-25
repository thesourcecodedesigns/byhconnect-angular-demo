import {
  LayoutCategories,
  LayoutHistory,
  allUnits,
  checkLayout,
  landmarks,
  provideLayouts,
} from '@byh/layout';
import { TestBed } from '@angular/core/testing';

import { cinema, hallEvents, hallSpaces, restaurant, seminar, stadium } from './categories';

const everyCategory = [restaurant(), hallSpaces(), hallEvents(), cinema(), seminar(), stadium()];

describe('categories', () => {
  it('starts every template with a drawing that has no problems', () => {
    for (const category of everyCategory) {
      expect(category.templates.length).toBeGreaterThan(0);
      for (const template of category.templates) {
        const layout = template.build('x');
        expect(layout.viewType).toBe(category.viewType);
        // An empty template only asks for its first table or row.
        const problems = checkLayout(layout, category.limits);
        if (allUnits(layout).length) expect(problems, template.id).toEqual([]);
        else expect(problems.length, template.id).toBe(1);
      }
    }
  });

  it('replaces only the settings that are given', () => {
    const base = cinema();
    const own = cinema({ words: { status: { closed: 'held back' } }, limits: { tiers: 3 } });
    expect(own.words.status).toEqual({ ...base.words.status, closed: 'held back' });
    expect(own.words.many).toBe('seats');
    expect(own.limits).toEqual({ ...base.limits, tiers: 3 });
    expect(own.landmarks).toEqual(landmarks());
    expect(base.limits.tiers).toBe(6);
  });

  it('checks a drawing against the limits of its category', () => {
    const { templates, limits } = stadium({ limits: { stands: 2 } });
    const ground = templates.find((t) => t.build('g').floors.length > 2)!.build('g');
    expect(checkLayout(ground, limits).map((p) => p.message)).toContain(
      `Use up to 2 stands. There are ${ground.floors.length}.`,
    );
  });

  it('finds only the categories the app listed', () => {
    TestBed.configureTestingModule({ providers: [provideLayouts(cinema(), restaurant())] });
    const categories = TestBed.inject(LayoutCategories);
    expect(categories.get('cinema')?.design.id).toBe('seats');
    expect(categories.get('restaurant')?.design.id).toBe('tables');
    expect(categories.get('stadium')).toBeUndefined();
  });
});

describe('LayoutHistory', () => {
  it('undoes and redoes a change, and forgets redo after a new one', () => {
    let draft = restaurant()
      .templates.find((t) => allUnits(t.build('x')).length)!
      .build('x');
    const name = draft.floors[0].label;
    const history = new LayoutHistory(
      () => draft,
      (next) => (draft = next),
    );
    const rename = (label: string) =>
      history.editFloor(draft.floors[0].id, (f) => (f.label = label));
    rename('Terrace');
    history.undo();
    expect(draft.floors[0].label).toBe(name);
    history.redo();
    expect(draft.floors[0].label).toBe('Terrace');
    history.undo();
    rename('Garden');
    expect(history.canRedo()).toBe(false);
  });
});
