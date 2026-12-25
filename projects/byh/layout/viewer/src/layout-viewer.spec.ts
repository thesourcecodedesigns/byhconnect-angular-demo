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

  it('moves a whole row with the arrow keys, only while editing', async () => {
    await show(cinema());
    const host = fixture.componentInstance;
    const right = () =>
      all('.unit')[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    right();
    expect(host.moves).toEqual([]);
    host.editable.set(true);
    await fixture.whenStable();
    right();
    expect(host.moves).toEqual([
      { id: `row:${host.layout().floors[0].units[0].row}`, dx: 1, dy: 0 },
    ]);
  });
});
