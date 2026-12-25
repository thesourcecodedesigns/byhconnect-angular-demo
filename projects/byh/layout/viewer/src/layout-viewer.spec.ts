import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { type Layout, type LayoutCategory, type UnitStatus, provideLayouts } from '@byh/layout';
import { cinema, hallSpaces, restaurant, stadium } from '@byh/layout/categories';
import { type LayoutPart, LayoutViewer } from '@byh/layout/viewer';

@Component({
  imports: [LayoutViewer],
  template: `
    <byh-layout-viewer
      [category]="category()"
      [layout]="layout()"
      [part]="part()"
      [statuses]="statuses()"
      [pickAny]="pickAny()"
      [editable]="editable()"
      [selectedId]="selectedId()"
      [selectedIds]="selectedIds()"
      (toggled)="toggles.push($event)"
      [(floorId)]="floorId"
      (pick)="picked.push($event)"
      (moved)="moves.push($event)"
    />
  `,
})
class Host {
  readonly category = signal('cinema');
  readonly layout = signal<Layout>(build(cinema()));
  readonly part = signal<LayoutPart>('auto');
  readonly statuses = signal<Record<string, UnitStatus> | null>(null);
  readonly pickAny = signal(false);
  readonly editable = signal(false);
  readonly floorId = signal('');
  readonly selectedId = signal<string | null>(null);
  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly toggles: string[] = [];
  readonly picked: (string | null)[] = [];
  readonly moves: unknown[] = [];
}

const build = (category: LayoutCategory): Layout =>
  category.templates.map((t) => t.build('x')).find((l) => l.floors[0].units.length)!;

let fixture: ComponentFixture<Host>;
const page = () => fixture.nativeElement as HTMLElement;
const all = (selector: string) => page().querySelectorAll<SVGElement>(selector);
const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

const show = async (category: LayoutCategory, change: (host: Host) => void = () => undefined) => {
  fixture.componentInstance.category.set(category.id);
  fixture.componentInstance.layout.set(build(category));
  change(fixture.componentInstance);
  await fixture.whenStable();
};

describe('LayoutViewer', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideLayouts(restaurant(), hallSpaces(), cinema(), stadium(), {
          ...cinema(),
          id: 'offline',
          design: { id: 'offline', view: () => Promise.reject(new Error('offline')) },
        }),
      ],
    });
    fixture = TestBed.createComponent(Host);
  });

  it('loads the design of the category, and changes it with the category', async () => {
    await show(restaurant());
    expect(all('byh-tables-drawing').length).toBe(1);
    await show(hallSpaces());
    expect(all('byh-tables-drawing .space').length).toBeGreaterThan(0);
    await show(cinema());
    expect(all('byh-tables-drawing').length).toBe(0);
    expect(all('byh-seats-drawing .unit').length).toBe(build(cinema()).floors[0].units.length);
    await show(stadium());
    expect(all('byh-stadium-map .stand').length).toBe(build(stadium()).floors.length);
  });

  it('says so when there is no design, a wrong drawing or no connection', async () => {
    await show(cinema(), (h) => h.category.set('library'));
    expect(page().textContent).toContain('There is no layout design for “library”.');
    await show(cinema(), (h) => h.category.set('restaurant'));
    expect(page().textContent).toContain('This layout does not fit “restaurant”.');
    await show(cinema(), (h) => h.layout.update((l) => ({ ...l, schemaVersion: 2 as 1 })));
    expect(page().textContent).toContain('saved by a newer version of the app');
    await show(cinema(), (h) => h.category.set('offline'));
    expect(page().textContent).toContain('The layout could not be loaded.');
  });

  it('opens the seats of a stand, and shows only the part that is asked for', async () => {
    await show(stadium());
    const host = fixture.componentInstance;
    click(all('.stand')[1]);
    await fixture.whenStable();
    expect(host.floorId()).toBe(host.layout().floors[1].id);
    expect(all('.unit').length).toBe(host.layout().floors[1].units.length);
    host.part.set('overview');
    await fixture.whenStable();
    expect(all('.unit').length).toBe(0);
    expect(all('.stand')[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('counts free seats on the stadium map once the statuses are known', async () => {
    await show(stadium());
    const stand = fixture.componentInstance.layout().floors[0];
    const seats = stand.units.length;
    expect(all('.stand')[0].getAttribute('aria-label')).toMatch(new RegExp(`, ${seats} seats$`));
    fixture.componentInstance.statuses.set({ [stand.units[0].unitId]: 'booked' });
    await fixture.whenStable();
    expect(all('.stand')[0].getAttribute('aria-label')).toContain(
      `${seats - 1} of ${seats} seats free`,
    );
  });

  it('lets guests choose free seats only, and partners any seat', async () => {
    const [taken, free] = build(cinema()).floors[0].units;
    await show(cinema(), (h) => h.statuses.set({ [taken.unitId]: 'booked' }));
    const host = fixture.componentInstance;
    click(all('.unit')[0]);
    click(all('.unit')[1]);
    expect(host.picked).toEqual([free.unitId]);
    expect(all('.unit')[0].getAttribute('aria-label')).toContain('sold');
    host.pickAny.set(true);
    await fixture.whenStable();
    click(all('.unit')[0]);
    expect(host.picked).toEqual([free.unitId, taken.unitId]);
  });

  describe('zoom', () => {
    let width = 0;
    const label = (name: string) =>
      [...page().querySelectorAll('button')].find(
        (b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name,
      );
    const zoom = () => page().querySelector<HTMLElement>('.frame > div')!.style.width;
    const press = async (name: string) => {
      label(name)!.click();
      await fixture.whenStable();
    };

    beforeEach(() => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private readonly changed: () => void) {}
          observe = () => this.changed();
          disconnect = () => undefined;
        },
      );
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('is offered only while items are too small to tap', async () => {
      width = 340;
      await show(cinema());
      expect(label('Zoom in')).toBeDefined();
      await show(restaurant());
      expect(label('Zoom in')).toBeUndefined();
    });

    it('is not offered on a wide drawing', async () => {
      width = 900;
      await show(cinema());
      expect(label('Zoom in')).toBeUndefined();
    });

    it('zooms in up to a limit, fits again, and starts over on another stand', async () => {
      width = 340;
      await show(stadium(), (h) => h.floorId.set(h.layout().floors[0].id));
      expect(zoom()).toBe('100%');
      await press('Zoom in');
      expect(zoom()).toBe('150%');
      for (let i = 0; i < 6; i++) await press('Zoom in');
      expect(label('Zoom in')!.getAttribute('aria-disabled')).toBe('true');
      expect(parseFloat(zoom())).toBeCloseTo((48 / (340 / 24)) * 100, 0);
      await press('Fit to screen');
      expect(zoom()).toBe('100%');
      await press('Zoom in');
      fixture.componentInstance.floorId.set(fixture.componentInstance.layout().floors[1].id);
      await fixture.whenStable();
      expect(zoom()).toBe('100%');
    });
  });

  describe('arrow keys', () => {
    const key = async (name: string, options: KeyboardEventInit = {}) => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...options }),
      );
      await fixture.whenStable();
    };
    const at = () => document.activeElement!.getAttribute('aria-label')!.split(',')[0];
    const stops = () => page().querySelectorAll('svg [tabindex="0"]').length;

    it('go through the seats, which are one stop for the Tab key', async () => {
      document.body.append(page());
      await show(cinema());
      expect(stops()).toBe(1);
      all('.unit')[0].focus();
      await key('ArrowRight');
      expect(at()).toBe('Seat A2');
      await key('ArrowDown');
      expect(at()).toMatch(/^Seat B/);
      await key('End');
      const { units } = fixture.componentInstance.layout().floors[0];
      expect(at()).toBe(`Seat ${units.filter((u) => u.row === 'B').at(-1)!.label}`);
      await key('ArrowRight');
      expect(at()).toBe('Seat C1');
      await key('Home', { ctrlKey: true });
      expect(at()).toBe('Seat A1');
      await key('ArrowLeft');
      expect(at()).toBe('Seat A1');
      await key('End', { ctrlKey: true });
      expect(stops()).toBe(1);
      expect(document.activeElement!.getAttribute('tabindex')).toBe('0');
    });

    it('reach every table, and landmarks only while editing', async () => {
      document.body.append(page());
      await show(restaurant());
      const { units, landmarks } = fixture.componentInstance.layout().floors[0];
      const reached = async () => {
        await key('Home', { ctrlKey: true });
        const seen = new Set<Element>();
        while (!seen.has(document.activeElement!)) {
          seen.add(document.activeElement!);
          await key('ArrowRight');
        }
        return seen.size;
      };
      all('.unit')[0].focus();
      expect(await reached()).toBe(units.length);
      fixture.componentInstance.editable.set(true);
      await fixture.whenStable();
      expect(await reached()).toBe(units.length + landmarks.length);
    });

    it('go around the stands', async () => {
      document.body.append(page());
      await show(stadium());
      expect(stops()).toBe(1);
      all('.stand')[0].focus();
      await key('ArrowLeft');
      expect(document.activeElement).toBe([...all('.stand')].at(-1));
      await key('ArrowRight');
      expect(document.activeElement).toBe(all('.stand')[0]);
    });
  });

  it('moves everything that is selected together', async () => {
    await show(restaurant());
    const host = fixture.componentInstance;
    const [a, b] = host.layout().floors[0].units;
    host.editable.set(true);
    host.selectedIds.set(new Set([a.unitId, b.unitId]));
    await fixture.whenStable();
    all('.unit')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(host.moves).toEqual([{ id: a.unitId, dx: 0, dy: 1, ids: [a.unitId, b.unitId] }]);
    all('.unit')[2].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }),
    );
    expect(host.toggles).toEqual([host.layout().floors[0].units[2].unitId]);
  });

  it('draws curved rows in a taller drawing, and turns the seats at the ends', async () => {
    const straight = build(cinema());
    await show(cinema());
    const box = () =>
      page().querySelector('svg.plan')!.getAttribute('viewBox')!.split(' ').map(Number);
    const height = box()[3];
    expect(all('.unit')[0].getAttribute('transform')).not.toContain('rotate');
    fixture.componentInstance.layout.set({
      ...straight,
      floors: straight.floors.map((f) => ({ ...f, rowShape: 'strong' as const })),
    });
    await fixture.whenStable();
    expect(box()[3]).toBeGreaterThan(height);
    expect(all('.unit')[0].getAttribute('transform')).toContain('rotate(');
  });

  it('moves a whole row with the arrow keys, only while it is selected', async () => {
    await show(cinema());
    const host = fixture.componentInstance;
    const right = () =>
      all('.unit')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    right();
    expect(host.moves).toEqual([]);
    host.editable.set(true);
    await fixture.whenStable();
    right();
    expect(host.moves).toEqual([]);
    host.selectedId.set(host.layout().floors[0].units[0].unitId);
    await fixture.whenStable();
    right();
    expect(host.moves).toEqual([
      { id: `row:${host.layout().floors[0].units[0].row}`, dx: 1, dy: 0 },
    ]);
  });
});
