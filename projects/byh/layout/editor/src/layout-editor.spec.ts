import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
  type Layout,
  type LayoutCategory,
  type LayoutOverrides,
  type LayoutProblem,
  allUnits,
  provideLayouts,
} from '@byh/layout';
import { cinema, hallSpaces, restaurant, stadium } from '@byh/layout/categories';
import { LayoutEditor } from '@byh/layout/editor';

@Component({
  imports: [LayoutEditor],
  template: `
    <byh-layout-editor
      [category]="category()"
      [config]="config()"
      [(layout)]="layout"
      [extraProblems]="extra()"
    >
      <span editorStatus>Saved just now</span>
      <p>From the app</p>
    </byh-layout-editor>
  `,
})
class Host {
  readonly category = signal('restaurant');
  readonly config = signal<LayoutOverrides>({});
  readonly layout = signal<Layout | null>(null);
  readonly extra = signal<LayoutProblem[]>([]);
}

const build = (category: LayoutCategory): Layout =>
  category.templates.map((t) => t.build('x')).find((l) => l.floors[0].units.length)!;

let fixture: ComponentFixture<Host>;
let host: Host;
const page = () => fixture.nativeElement as HTMLElement;
const layout = () => host.layout()!;
const settle = () => fixture.whenStable();

const show = async (category: LayoutCategory, drawing: Layout | null = build(category)) => {
  host.category.set(category.id);
  host.layout.set(drawing);
  await settle();
};
const button = (name: string) =>
  [...page().querySelectorAll('button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name,
  )!;
const press = async (name: string) => {
  button(name).click();
  await settle();
};
const field = (label: string) =>
  [...page().querySelectorAll('label')]
    .find((l) => l.querySelector('span')?.textContent === label)!
    .querySelector<HTMLInputElement>('input, select')!;
const fill = async (label: string, value: string) => {
  const f = field(label);
  f.value = value;
  f.dispatchEvent(new Event('change'));
  await settle();
  return field(label)?.value;
};
/** Selects the unit at this place in the drawing. */
const select = async (index: number) => {
  page()
    .querySelectorAll('.unit')
    [index].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
};

describe('LayoutEditor', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({
      providers: [
        provideLayouts(restaurant(), hallSpaces(), cinema(), stadium({ limits: { stands: 13 } }), {
          ...cinema(),
          id: 'shown-only',
          design: { ...cinema().design, edit: undefined },
        }),
      ],
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
  });

  it('loads the tools of the category', async () => {
    await show(restaurant());
    expect(page().querySelector('byh-tables-editor')).toBeTruthy();
    expect(button('Table')).toBeTruthy();
    await show(hallSpaces());
    expect(button('Table')).toBeUndefined();
    expect(button('Space')).toBeTruthy();
    await show(cinema());
    expect(page().querySelector('byh-seats-editor')).toBeTruthy();
    await show(stadium());
    expect(page().querySelector('byh-stands-editor byh-stadium-map')).toBeTruthy();
  });

  it('says so when a category is unknown, cannot be edited or does not fit', async () => {
    await show(cinema());
    host.category.set('library');
    await settle();
    expect(page().textContent).toContain('There is no layout editor for “library”.');
    host.category.set('shown-only');
    await settle();
    expect(page().textContent).toContain('There is no layout editor for “shown-only”.');
    host.category.set('restaurant');
    await settle();
    expect(page().textContent).toContain('This layout does not fit “restaurant”.');
  });

  it('offers only the features and landmarks of the category', async () => {
    await show(cinema());
    expect(button('Level')).toBeTruthy();
    expect(page().textContent).not.toContain('Trace a photo');
    host.config.set({
      features: { floors: false, trace: true },
      landmarks: [{ kind: 'bar', label: 'Snacks', w: 4, h: 2 }],
    });
    await settle();
    expect(button('Level')).toBeUndefined();
    expect(page().textContent).toContain('Trace a photo');
    await press('Landmark');
    expect(page().querySelectorAll('[role=menuitem]').length).toBe(1);
    await press('Snacks');
    expect(layout().floors[0].landmarks.at(-1)!.label).toBe('Snacks');
  });

  it('starts from a template or from the number of tables', async () => {
    await show(restaurant(), null);
    await fill('Tables that seat 6', '3');
    await press('Create plan with 11 tables');
    expect(allUnits(layout()).length).toBe(11);
    await show(cinema(), null);
    expect(page().textContent).not.toContain('tell us what you have');
    page().querySelector<HTMLButtonElement>('.lv-choice')!.click();
    await settle();
    expect(layout().viewType).toBe('seatMap');
  });

  it('shows what the app puts in it, and its problems after its own', async () => {
    await show(restaurant());
    expect(page().textContent).toContain('Saved just now');
    expect(page().textContent).toContain('From the app');
    expect(page().textContent).toContain('passes every check');
    const { unitId } = layout().floors[0].units[1];
    host.extra.set([{ floorId: layout().floors[0].id, itemId: unitId, message: 'Booked today.' }]);
    await settle();
    await press('Booked today.');
    expect(page().querySelectorAll('.unit')[1].classList).toContain('selected');
  });

  it('changes a table, keeps numbers within the limits, and undoes it', async () => {
    await show(restaurant());
    const before = layout();
    await select(0);
    expect(await fill('Seats', '99')).toBe('24');
    expect(await fill('Seats', '99')).toBe('24');
    expect(layout().floors[0].units[0].seats).toBe(24);
    await press('Undo');
    await press('Undo');
    expect(layout()).toEqual(before);
    await press('Redo');
    expect(layout().floors[0].units[0].seats).toBe(24);
  });

  it('forgets undo steps when the app shows another drawing', async () => {
    await show(restaurant());
    await press('Table');
    expect(button('Undo').disabled).toBe(false);
    // The same drawing in a new object is not another one.
    host.layout.set(structuredClone(layout()));
    await settle();
    expect(button('Undo').disabled).toBe(false);
    await show(restaurant(), restaurant().templates[1].build('y'));
    expect(button('Undo').disabled).toBe(true);
  });

  it('asks before it removes a floor with tables, but not an empty one', async () => {
    await show(restaurant());
    const floors = layout().floors.length;
    await press('Floor');
    const { label } = layout().floors.at(-1)!;
    await press(`Remove floor ${label}`);
    expect(layout().floors.length).toBe(floors);
    await press('Floor');
    await press(layout().floors[0].label);
    await press(`Remove floor ${layout().floors[0].label}`);
    expect(layout().floors.length).toBe(floors + 1);
    expect(page().querySelector('dialog')!.open).toBe(true);
    await press('Remove floor');
    expect(layout().floors.length).toBe(floors);
  });

  it('adds, renames, redraws and removes a row', async () => {
    await show(cinema());
    const rows = () => new Set(layout().floors[0].units.map((u) => u.row));
    const count = rows().size;
    await fill('Rows', '1');
    await fill('Seats in each', '10');
    await press('Add 10 seats');
    expect(rows().size).toBe(count + 1);
    const taken = layout().floors[0].units[0].row!;
    const own = field('Row').value;
    expect(await fill('Row', taken)).toBe(own);
    expect(page().textContent).toContain(`Row ${taken} already exists.`);
    expect(await fill('Row', 'zz')).toBe('ZZ');
    await fill('Seats', '8');
    expect(layout().floors[0].units.filter((u) => u.row === 'ZZ').length).toBe(8);
    await press('Remove row ZZ');
    expect(rows().size).toBe(count);
  });

  it('keeps a price tier that is in use', async () => {
    await show(cinema());
    const { sections } = layout().floors[0];
    await press(`Remove ${sections[0].label}`);
    expect(layout().floors[0].sections.length).toBe(sections.length);
    expect(page().textContent).toContain('Move its rows to another tier first.');
  });

  it('copies a stand next to it, up to the limit of the category', async () => {
    const category = stadium();
    const ground = category.templates.map((t) => t.build('g')).find((g) => g.floors.length <= 12)!;
    await show(category, ground);
    while (button('Copy stand')) await press('Copy stand');
    expect(layout().floors.length).toBe(13);
    expect(layout().floors[1].units.length).toBe(ground.floors[0].units.length);
    expect(new Set(allUnits(layout()).map((u) => u.unitId)).size).toBe(allUnits(layout()).length);
    expect(page().textContent).toContain('passes every check');
  });

  it('removes with the Delete key, but not while typing', async () => {
    await show(restaurant());
    const count = layout().floors[0].units.length;
    await select(0);
    const key = () => new KeyboardEvent('keydown', { key: 'Delete', bubbles: true });
    field('Number').dispatchEvent(key());
    await settle();
    expect(layout().floors[0].units.length).toBe(count);
    page().querySelector('.unit')!.dispatchEvent(key());
    await settle();
    expect(layout().floors[0].units.length).toBe(count - 1);
  });
});
