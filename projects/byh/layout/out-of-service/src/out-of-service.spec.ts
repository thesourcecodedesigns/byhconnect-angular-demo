import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ALL_IN_SERVICE,
  type Layout,
  type LayoutCategory,
  type OutOfService,
  outOfServiceIds,
  provideLayouts,
  standsOf,
  takeOut,
} from '@byh/layout';
import { cinema, hallSpaces, restaurant, stadium } from '@byh/layout/categories';
import { OutOfServiceEditor } from '@byh/layout/out-of-service';
import { LayoutViewer } from '@byh/layout/viewer';

const build = (category: LayoutCategory): Layout =>
  category.templates.map((t) => t.build('x')).find((l) => l.floors[0].units.length)!;

@Component({
  imports: [LayoutViewer, OutOfServiceEditor],
  template: `
    <byh-out-of-service [category]="category()" [layout]="layout()" [(outOfService)]="out" />
    <div class="guest">
      <byh-layout-viewer
        [category]="category()"
        [layout]="layout()"
        [outOfService]="out()"
        [(floorId)]="floorId"
        (pick)="picked.push($event)"
      />
    </div>
  `,
})
class Host {
  readonly category = signal('restaurant');
  readonly layout = signal(build(restaurant()));
  readonly out = signal<OutOfService>(ALL_IN_SERVICE);
  readonly floorId = signal('');
  readonly picked: (string | null)[] = [];
}

let fixture: ComponentFixture<Host>;
let host: Host;
const page = () => fixture.nativeElement as HTMLElement;
const settle = () => fixture.whenStable();
const show = async (category: LayoutCategory) => {
  host.category.set(category.id);
  host.layout.set(build(category));
  await settle();
};
const click = async (el: Element) => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await settle();
};
const partner = (selector: string) => page().querySelectorAll(`byh-out-of-service ${selector}`);
const guest = (selector: string) => page().querySelectorAll(`.guest ${selector}`);
const press = (name: string) =>
  click([...partner('button')].find((b) => b.textContent?.trim() === name)!);
const why = (text: string) => {
  const field = partner('input')[0] as HTMLInputElement;
  field.value = text;
  field.dispatchEvent(new Event('input'));
};

describe('OutOfServiceEditor', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideLayouts(restaurant(), hallSpaces(), cinema(), stadium())],
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
  });

  it('takes several tables or a space out, so guests cannot choose them', async () => {
    for (const category of [restaurant(), hallSpaces()]) {
      host.out.set(ALL_IN_SERVICE);
      host.picked.length = 0;
      await show(category);
      const [a, b, c] = host.layout().floors[0].units;
      await click(partner('.unit')[0]);
      await click(partner('.unit')[1]);
      why(' Broken ');
      await press('Take out of service');
      expect(host.out().units).toEqual({ [a.unitId]: 'Broken', [b.unitId]: 'Broken' });
      for (const i of [0, 1, 2]) await click(guest('.unit')[i]);
      expect(host.picked).toEqual([c.unitId]);
      const label = guest('.unit')[0].getAttribute('aria-label');
      expect(label).toContain('out of service');
      expect(guest('.unit')[0].getAttribute('aria-disabled')).toBe('true');
      expect(guest('.key')[0].textContent).toContain('out of service');
      // The reason is for the partner only.
      expect(partner('.lv-out-list')[0].textContent).toContain('Broken');
      expect(page().querySelector('.guest')!.textContent).not.toContain('Broken');
    }
  });

  it('chooses a whole row, and puts part of it back', async () => {
    await show(cinema());
    const { units } = host.layout().floors[0];
    const row = units.filter((u) => u.row === units[0].row);
    await click(partner('.unit')[0]);
    await press(`Choose all of row ${units[0].row}`);
    await press('Take out of service');
    expect(Object.keys(host.out().units).length).toBe(row.length);
    await click(partner('.unit')[0]);
    await press('Put back in service');
    expect(Object.keys(host.out().units).length).toBe(row.length - 1);
    await press('Put back');
    expect(host.out()).toEqual(ALL_IN_SERVICE);
    expect(guest('.key').length).toBe(0);
  });

  it('takes a whole stand out, and guests cannot open it', async () => {
    await show(stadium());
    const [, stand, next] = host.layout().floors;
    await click(partner('.stand')[1]);
    await press(`Take all of ${stand.label} out`);
    expect(Object.keys(host.out().floors)).toEqual([stand.id]);
    expect(outOfServiceIds(host.layout(), host.out()).size).toBe(stand.units.length);
    expect(guest('.stand')[1].getAttribute('aria-label')).toContain('out of service');
    await click(guest('.stand')[1]);
    expect(host.floorId()).toBe('');
    await click(guest('.stand')[2]);
    expect(host.floorId()).toBe(next.id);
    await press(`Put ${stand.label} back in service`);
    expect(host.out()).toEqual(ALL_IN_SERVICE);
  });

  it('counts a sold seat as sold, and never as free', () => {
    const layout = build(stadium());
    const [a, b, c] = layout.floors[0].units;
    const out = takeOut(ALL_IN_SERVICE, { units: [a.unitId, b.unitId] });
    const [stand] = standsOf(layout, { [a.unitId]: 'booked', [c.unitId]: 'closed' }, out);
    expect(stand).toMatchObject({ sold: 1, out: 1, held: 1, free: stand.seats - 3, closed: false });
  });
});
