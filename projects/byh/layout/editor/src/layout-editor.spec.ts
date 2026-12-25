import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ALL_IN_SERVICE,
  type Layout,
  type LayoutCategory,
  type LayoutOverrides,
  type LayoutProblem,
  type OutOfService,
  allUnits,
  provideLayouts,
} from '@byh/layout';
import { cinema, hallSpaces, restaurant, stadium } from '@byh/layout/categories';
import { ItemActions, ItemForm, LayoutEditor, NumberField } from '@byh/layout/editor';

@Component({
  imports: [ItemActions, ItemForm, LayoutEditor, NumberField],
  template: `
    <byh-layout-editor
      [category]="category()"
      [config]="config()"
      [(layout)]="layout"
      [(outOfService)]="out"
      [extraProblems]="extra()"
    >
      <span editorStatus>Saved just now</span>
      <p>From the app</p>
      @if (own()) {
        <ng-template byhItemForm="table" let-table let-edit="edit" let-close="close">
          <byh-number-field
            label="Covers"
            [max]="9"
            [value]="table.seats"
            (changed)="edit({ seats: $event, label: 'T' + $event })"
          />
          <button type="button" (click)="close()">Done</button>
        </ng-template>
        <ng-template byhItemActions="seat" let-row>
          <p>Only {{ row.seat.label }} of {{ row.size }}</p>
        </ng-template>
      }
    </byh-layout-editor>
  `,
})
class Host {
  readonly category = signal('restaurant');
  readonly config = signal<LayoutOverrides>({});
  readonly layout = signal<Layout | null>(null);
  readonly extra = signal<LayoutProblem[]>([]);
  readonly own = signal(false);
  readonly out = signal<OutOfService>(ALL_IN_SERVICE);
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

/** The aisles of the row in the popover. The panel for new rows has a field with the same label. */
const aisles = () => [...popover()!.querySelectorAll('select')].at(-1)!;

/** The Undo button in the message, not the one in the bar. */
const undoMessage = async () => {
  page().querySelector<HTMLElement>('.lv-note .lv-link')!.click();
  await settle();
};

const popover = () => page().querySelector<HTMLDialogElement>('byh-layout-popover dialog');
const heading = () => popover()?.querySelector('h2')?.textContent;
const key = async (target: Element, name: string) => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  );
  await settle();
};

const rightClick = async (target: Element, options: MouseEventInit = { button: 2 }) => {
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ...options });
  target.dispatchEvent(event);
  await settle();
  return event.defaultPrevented;
};
const choices = () =>
  [...page().querySelectorAll('byh-context-menu [role=menuitem]')].map((b) =>
    b.textContent!.trim(),
  );

describe('LayoutEditor', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.show ??= function (this: HTMLDialogElement) {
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
    host.category.set('cinema');
    host.layout.update((l) => l && { ...l, schemaVersion: 2 as 1 });
    await settle();
    expect(page().textContent).toContain('saved by a newer version of the app');
    expect(page().querySelector('byh-editor-frame')).toBeNull();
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

  it('keeps removed seats and the place of a row when it is drawn again', async () => {
    await show(cinema());
    const { row } = layout().floors[0].units[0];
    const seats = () => layout().floors[0].units.filter((u) => u.row === row);
    const start = seats();
    await select(3);
    await press(`Remove seat ${row}4`);
    await select(0);
    await key(page().querySelector('.unit')!, 'ArrowLeft');
    await select(0);
    const other = aisles().value === '1' ? '2' : '1';
    aisles().value = other;
    aisles().dispatchEvent(new Event('change'));
    await settle();
    expect(seats().length).toBe(start.length - 1);
    expect(seats().some((s) => s.label === `${row}4`)).toBe(false);
    expect(seats()[0].x).toBe(start[0].x - 1);
    expect(seats()[0].unitId).toBe(start[0].unitId);
    expect(aisles().value).toBe(other);
    await press('Put back 1 removed seat');
    expect(seats().map((s) => s.label)).toEqual(start.map((s) => s.label));
    expect(button('Put back 1 removed seat')).toBeUndefined();
  });

  it('still finds an aisle when the seat beside it is removed', async () => {
    await show(cinema());
    const { units } = layout().floors[0];
    const { row } = units[0];
    const seats = units.filter((u) => u.row === row);
    const beside = seats.findIndex((s, i) => seats[i + 1]?.x > s.x + 1);
    await select(0);
    const before = aisles().value;
    await select(beside);
    await press(`Remove seat ${seats[beside].label}`);
    await select(0);
    expect(aisles().value).toBe(before);
  });

  it('gives all seats back rather than an empty row', async () => {
    await show(cinema());
    const { row } = layout().floors[0].units[0];
    await select(0);
    await press(`Remove seat ${row}1`);
    await fill('Seats', '1');
    expect(layout().floors[0].units.filter((u) => u.row === row).length).toBe(1);
  });

  it('redoes with Ctrl+Y and with Ctrl+Shift+Z', async () => {
    await show(restaurant());
    const press = async (name: string, shiftKey = false) => {
      page().dispatchEvent(
        new KeyboardEvent('keydown', { key: name, ctrlKey: true, shiftKey, bubbles: true }),
      );
      await settle();
    };
    const before = layout();
    await select(0);
    await key(page().querySelector('.unit')!, 'ArrowRight');
    const after = layout();
    expect(after).not.toEqual(before);
    await press('z');
    expect(layout()).toEqual(before);
    await press('y');
    expect(layout()).toEqual(after);
    await press('z');
    await press('Z', true);
    expect(layout()).toEqual(after);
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

  it('opens a popover for what is chosen or added, with the first field ready', async () => {
    await show(restaurant());
    expect(popover()).toBeNull();
    await select(0);
    expect(popover()!.open).toBe(true);
    expect(heading()).toBe(`Table ${layout().floors[0].units[0].label}`);
    expect(document.getElementById(popover()!.getAttribute('aria-labelledby')!)).toBeTruthy();
    expect(document.activeElement).toBe(field('Number'));
    const unit = page().querySelector('.unit')!;
    expect(unit.getAttribute('aria-haspopup')).toBe('dialog');
    expect(unit.getAttribute('aria-expanded')).toBe('true');
    await press('Table');
    expect(heading()).toBe(`Table ${layout().floors[0].units.at(-1)!.label}`);
    await press('Landmark');
    await press('Bar');
    expect(heading()).toBe('Bar');
    expect(await fill('Label', 'Wine bar')).toBe('Wine bar');
    expect(heading()).toBe('Wine bar');
    await show(cinema());
    await press('Add 24 seats');
    expect(heading()).toMatch(/^Row /);
    await show(hallSpaces());
    await press('Space');
    expect(await fill('Width', '9')).toBe('9');
    expect(layout().floors[0].units.at(-1)!.w).toBe(9);
  });

  it('closes with Esc and gives the focus back to the item', async () => {
    await show(restaurant());
    await select(0);
    await key(field('Number'), 'Escape');
    expect(popover()).toBeNull();
    const unit = page().querySelector('.unit')!;
    expect(document.activeElement).toBe(unit);
    expect(unit.classList).toContain('selected');
    await select(0);
    await key(unit, 'Escape');
    expect(popover()).toBeNull();
    await select(0);
    await press('Close');
    expect(popover()).toBeNull();
  });

  it('closes when its item is removed, and keeps the focus in the editor', async () => {
    await show(restaurant());
    await select(0);
    await press('Remove');
    expect(popover()).toBeNull();
    expect(document.activeElement).toBe(page().querySelector('.lv-canvas'));
  });

  it('has the buttons of an item in one toolbar', async () => {
    await show(restaurant());
    await select(0);
    const bar = popover()!.querySelector('[role=toolbar]')!;
    const stops = [...bar.querySelectorAll('button')].filter((b) => b.tabIndex === 0);
    expect(stops.length).toBe(1);
  });

  it('stays on a row while its seats are drawn again, and says why a name is refused there', async () => {
    await show(cinema());
    await select(0);
    const { row } = layout().floors[0].units[0];
    const other = layout().floors[0].units.find((u) => u.row !== row)!.row!;
    await fill('Seats', '5');
    await fill('Seats', '7');
    expect(heading()).toBe(`Row ${row}`);
    await fill('Row', other);
    const text = popover()!.querySelector('[role=alert]')!;
    expect(text.textContent).toContain(`Row ${other} already exists.`);
    expect(field('Row').getAttribute('aria-describedby')).toBe(text.parentElement!.id);
    await fill('Row', 'QQ');
    expect(heading()).toBe('Row QQ');
    expect(popover()!.querySelector('[role=alert]')).toBeNull();
  });

  it('opens a stand from the ground and changes it', async () => {
    await show(stadium());
    page()
      .querySelectorAll('.stand')[1]
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    const { id } = layout().floors[1];
    expect(heading()).toBe(layout().floors[1].label);
    await fill('Gate', '12');
    await fill('Stand name', 'North end');
    const stand = layout().floors.find((f) => f.id === id)!;
    expect(stand.stand!.gate).toBe('12');
    expect(stand.label).toBe('North end');
    await select(0);
    expect(heading()).toMatch(/^Row /);
  });

  it('uses the templates of the app in place of its own', async () => {
    host.own.set(true);
    await show(restaurant());
    await select(0);
    expect(field('Covers')).toBeTruthy();
    expect(popover()!.textContent).not.toContain('Shape');
    expect(button('Duplicate')).toBeTruthy();
    const before = layout();
    await fill('Covers', '3');
    expect(layout().floors[0].units[0]).toMatchObject({ seats: 3, label: 'T3' });
    await press('Undo');
    expect(layout()).toEqual(before);
    await press('Done');
    expect(popover()).toBeNull();
    await show(cinema());
    await select(0);
    expect(field('Aisles')).toBeTruthy();
    expect(popover()!.textContent).toContain(`Only ${layout().floors[0].units[0].label} of`);
    expect(button(`Remove row ${layout().floors[0].units[0].row}`)).toBeUndefined();
  });

  it('disables one seat or its whole row from the right-click menu, and enables them again', async () => {
    await show(cinema());
    const { units } = layout().floors[0];
    const { label, row } = units[0];
    const first = () => page().querySelector('.unit')!;
    const before = layout();
    expect(await rightClick(first())).toBe(true);
    expect(popover()).toBeNull();
    expect(choices()).toEqual([
      `Edit row ${row}`,
      `Disable seat ${label}`,
      `Disable row ${row}`,
      `Remove seat ${label}`,
      `Remove row ${row}`,
    ]);
    await press(`Disable seat ${label}`);
    expect(choices()).toEqual([]);
    expect(Object.keys(host.out().units)).toEqual([units[0].unitId]);
    expect(page().textContent).toContain(`Seat ${label} is out of service.`);

    host.out.set({ units: { [units[0].unitId]: 'Broken' }, floors: {} });
    await rightClick(first());
    expect(choices()).toContain(`Enable seat ${label}`);
    await press(`Disable row ${row}`);
    expect(Object.keys(host.out().units).length).toBe(units.filter((u) => u.row === row).length);
    expect(host.out().units[units[0].unitId]).toBe('Broken');
    await rightClick(first());
    await press(`Enable row ${row}`);
    expect(host.out().units).toEqual({});
    expect(layout()).toEqual(before);
  });

  it('undoes disabling and enabling, with the reasons from before', async () => {
    await show(cinema());
    const [{ unitId, row }] = layout().floors[0].units;
    const before = { units: { [unitId]: 'Broken', other: 'Paint' }, floors: {} };
    host.out.set(before);
    await rightClick(page().querySelector('.unit')!);
    await press(`Disable row ${row}`);
    expect(host.out()).not.toEqual(before);
    await undoMessage();
    expect(host.out()).toEqual(before);
    expect(page().textContent).toContain(`Row ${row} is in use again.`);
    host.out.set({ units: { [unitId]: 'Broken' }, floors: {} });
    await rightClick(page().querySelector('.unit')!);
    await press(`Enable seat ${row}1`);
    expect(host.out().units).toEqual({});
    await undoMessage();
    expect(host.out().units).toEqual({ [unitId]: 'Broken' });
  });

  describe('several items', () => {
    const units = () => [...page().querySelectorAll('.lv-canvas .unit')];
    const add = async (index: number) => {
      units()[index].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
      );
      await settle();
    };
    const bar = () => page().querySelector('.lv-group strong')?.textContent;

    it('are selected, moved, copied and removed, each as one step to undo', async () => {
      await show(restaurant());
      const start = layout();
      const [a, b] = start.floors[0].units;
      const now = (id: string) => layout().floors[0].units.find((u) => u.unitId === id)!;
      await select(0);
      await add(1);
      expect(popover()).toBeNull();
      expect(bar()).toBe('2 tables selected');
      await key(units()[0], 'ArrowRight');
      expect([now(a.unitId).x, now(b.unitId).x]).toEqual([a.x + 1, b.x + 1]);
      await press('Undo');
      expect(layout()).toEqual(start);

      await press('Copy');
      expect(layout().floors[0].units.length).toBe(start.floors[0].units.length + 2);
      expect(new Set(layout().floors[0].units.map((u) => u.label)).size).toBe(
        layout().floors[0].units.length,
      );
      const [c, d] = layout().floors[0].units.slice(-2);
      expect([d.x - c.x, d.y - c.y]).toEqual([b.x - a.x, b.y - a.y]);
      expect(bar()).toBe('2 tables selected');
      await key(units()[0], 'Delete');
      expect(layout().floors[0].units).toEqual(start.floors[0].units);
      expect(bar()).toBeUndefined();
    });

    it('are disabled together, and keep the reasons they had', async () => {
      await show(restaurant());
      const ids = layout().floors[0].units.map((u) => u.unitId);
      host.out.set({ units: { [ids[0]]: 'Broken' }, floors: {} });
      await add(0);
      await add(1);
      await rightClick(units()[1]);
      expect(choices()).toEqual(['Disable all', 'Copy', 'Remove 2 tables']);
      await press('Disable all');
      expect(host.out().units).toEqual({ [ids[0]]: 'Broken', [ids[1]]: '' });
      expect(page().textContent).toContain('2 tables are out of service.');
      expect(button('Enable all')).toBeDefined();
      await undoMessage();
      expect(host.out().units).toEqual({ [ids[0]]: 'Broken' });
      await rightClick(units()[3]);
      expect(choices()[0]).toMatch(/^Edit table/);
    });

    it('can be every seat, whole rows, or nothing again with Esc', async () => {
      await show(cinema());
      const { units: seats } = layout().floors[0];
      const inRow = (row: string) => seats.filter((u) => u.row === row).length;
      await add(0);
      await add(seats.findIndex((u) => u.row === 'B'));
      await press('Select whole rows');
      expect(bar()).toBe(`${inRow('A') + inRow('B')} seats selected`);
      expect(button('Select whole rows')).toBeUndefined();
      expect(button('Line up')).toBeUndefined();
      await key(units()[0], 'Escape');
      expect(bar()).toBeUndefined();
      units()[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }),
      );
      await settle();
      expect(bar()).toBe(`${seats.length} seats selected`);
    });

    it('join with a click while “Select several” is on', async () => {
      await show(restaurant());
      await press('Select several');
      for (const i of [0, 1, 2])
        units()[i].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await settle();
      expect(bar()).toBe('3 tables selected');
      expect(popover()).toBeNull();
    });
  });

  it('curves the rows of a level, and undoes it', async () => {
    await show(cinema());
    await fill('Shape of the rows', 'strong');
    expect(layout().floors[0].rowShape).toBe('strong');
    await press('Undo');
    expect(layout().floors[0].rowShape).toBeUndefined();
  });

  it('opens the menu for a mouse only', async () => {
    await show(restaurant());
    const unit = page().querySelector('.unit')!;
    expect(await rightClick(unit, { button: 0 })).toBe(false);
    expect(choices()).toEqual([]);
    await rightClick(unit);
    expect(document.activeElement!.textContent).toContain('Edit table');
    await key(document.activeElement!, 'Escape');
    expect(choices()).toEqual([]);
    expect(document.activeElement).toBe(page().querySelector('.unit'));
    await rightClick(unit);
    await press(choices()[0]);
    expect(heading()).toMatch(/^Table /);
    await rightClick(page().querySelector('.landmark')!);
    expect(popover()).toBeNull();
    expect(choices().some((c) => c.startsWith('Disable'))).toBe(false);
  });

  it('disables a stand, and then offers no seat of it', async () => {
    await show(stadium());
    const { id, label } = layout().floors[0];
    await rightClick(page().querySelector('.stand')!);
    await press(`Disable ${label}`);
    expect(Object.keys(host.out().floors)).toEqual([id]);
    await rightClick(page().querySelector('.lv-canvas .unit')!);
    expect(choices().filter((c) => /able /.test(c))).toEqual([`Enable ${label}`]);
  });
});
