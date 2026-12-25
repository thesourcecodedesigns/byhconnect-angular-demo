import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { layoutText, standsOf } from '@byh/layout';
import { LAYOUT_VIEW, focusItem, isRightClick, itemOf } from '@byh/layout/viewer';

import { stadiumEnglish } from './english';

const TIER_COLOURS = 6;
/** The drawing is a little wider than it is high. */
const FLATTEN = 0.88;
/** The size of text that fits is the width, times this, divided by the number of letters. */
const FIT = 1.6;
/** Names are cut before their text gets smaller than this. */
const SMALLEST = 2.1;
/** The name and the number below it. A slanted stand has less width for them. */
const TEXT_HEIGHT = 5;
const EDGE = { one: { lower: [27, 47] }, two: { lower: [25, 36], upper: [38, 49] } } as const;

const point = (radius: number, angle: number): { x: number; y: number } => ({
  x: radius * Math.sin(angle),
  y: -radius * Math.cos(angle) * FLATTEN,
});

/** The outline of a stand between two angles. Angles start at the top and go clockwise. */
const wedge = (inner: number, outer: number, from: number, to: number): string => {
  const at = (r: number, a: number) => {
    const p = point(r, a);
    return `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  };
  // An arc cannot draw a full circle, so every stand is drawn as two halves.
  const mid = (from + to) / 2;
  const arc = (r: number, a: number, sweep: 0 | 1) =>
    `A${r} ${(r * FLATTEN).toFixed(2)} 0 0 ${sweep} ${at(r, a)}`;
  return (
    `M${at(outer, from)}${arc(outer, mid, 1)}${arc(outer, to, 1)}` +
    `L${at(inner, to)}${arc(inner, mid, 0)}${arc(inner, from, 0)}Z`
  );
};

/** The stands of a stadium around the pitch. Choosing one opens its seats. */
@Component({
  selector: 'byh-stadium-map',
  template: `
    <svg
      #svg
      viewBox="-50 -44 100 88"
      role="group"
      [attr.aria-label]="text.map"
      [attr.aria-description]="text.keys"
      (focusin)="focused.set(itemId($event))"
    >
      <ellipse class="grass" [attr.rx]="field()" [attr.ry]="field() * flatten" />
      <ellipse class="rope" [attr.rx]="field() - 1.5" [attr.ry]="(field() - 1.5) * flatten" />
      @if (cricket()) {
        <ellipse class="circle" rx="12" ry="9.5" />
        <rect class="strip" x="-1.8" y="-6" width="3.6" height="12" />
        <path class="line" d="M-1.8 -4.6H1.8M-1.8 4.6H1.8" />
      } @else {
        <rect class="line" x="-15" y="-9.5" width="30" height="19" />
        <path class="line" d="M0 -9.5V9.5" />
      }
      @for (s of shapes(); track s.id) {
        <g
          class="stand"
          [attr.data-item]="s.id"
          [attr.tabindex]="tabStop() === s.id ? 0 : -1"
          role="button"
          [class.selected]="s.id === view.openedId()"
          [class.full]="!s.free"
          [class.out]="s.closed"
          [class.problem]="view.problemIds().has(s.id)"
          [attr.data-tier]="s.colour"
          [attr.aria-label]="s.text"
          [attr.aria-haspopup]="view.openId() === undefined ? null : 'dialog'"
          [attr.aria-expanded]="view.openId() === undefined ? null : view.openId() === s.id"
          [attr.aria-pressed]="s.id === view.openedId()"
          [attr.aria-disabled]="s.closed && !view.pickAny()"
          (click)="open(s)"
          (contextmenu)="openMenu($event, s.id)"
          (keydown)="step($event, svg, s.id)"
          (keydown.enter)="open(s)"
          (keydown.space)="$event.preventDefault(); open(s)"
        >
          <path [attr.d]="s.path" />
          <text [attr.x]="s.at.x" [attr.y]="s.at.y - 1.1" [style.font-size.px]="s.size">
            {{ s.name }}
          </text>
          <text
            class="note"
            [attr.x]="s.at.x"
            [attr.y]="s.at.y + 2"
            [style.font-size.px]="s.noteSize"
          >
            {{ s.note }}
          </text>
        </g>
      }
    </svg>
  `,
  styleUrl: './stadium-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StadiumMap {
  protected readonly view = inject(LAYOUT_VIEW);
  protected readonly text = layoutText('stadium', stadiumEnglish);
  /** With statuses, the map shows how many seats are free. Without them, it shows all the seats. */
  private readonly sales = computed(() => !!this.view.statuses());
  private readonly stands = computed(() =>
    standsOf(this.view.layout(), this.view.statuses() ?? {}, this.view.outOfService()),
  );
  protected readonly cricket = computed(() => this.view.category().pitch === 'cricket');

  protected readonly flatten = FLATTEN;
  private readonly twoTiers = computed(() => this.stands().some((s) => s.ring === 'upper'));
  protected readonly field = computed(() => (this.twoTiers() ? 24 : 26));

  protected readonly shapes = computed(() =>
    this.stands().map((s) => {
      const ring = this.stands().filter((x) => x.ring === s.ring);
      const [inner, outer] = this.twoTiers() ? EDGE.two[s.ring] : EDGE.one.lower;
      const step = (2 * Math.PI) / ring.length;
      // The first stand is centred at the top.
      const middle = ring.indexOf(s) * step;
      const gap = Math.min(0.02, step / 10);
      const radius = (inner + outer) / 2;
      // The width for text: along the stand at the top and bottom, across it at the sides.
      const cos = Math.abs(Math.cos(middle));
      const sin = Math.abs(Math.sin(middle));
      const along = (step * radius) / Math.max(0.01, cos);
      const across = (outer - inner - TEXT_HEIGHT * cos) / Math.max(0.01, sin);
      const room = Math.min(along, across, 26);
      const note = s.closed
        ? this.text.closed
        : !this.sales()
          ? `${s.seats}`
          : s.free
            ? this.text.left(s.free)
            : this.text.full;
      const most = Math.max(2, Math.floor((room * FIT) / SMALLEST));
      const label = room < 9 || s.label.length > most ? this.text.short(s.label) : s.label;
      const name = label.length > most ? `${label.slice(0, most - 1).trimEnd()}…` : label;
      return {
        ...s,
        name,
        colour: Math.max(0, s.tier) % TIER_COLOURS,
        path: wedge(inner, outer, middle - step / 2 + gap, middle + step / 2 - gap),
        at: ring.length === 1 ? point(radius, 0) : point(radius, middle),
        size: Math.min(3.4, (room * FIT) / name.length),
        note,
        noteSize: Math.min(2.3, (room * FIT) / note.length),
        text: this.text.stand(
          s.label,
          s.tierLabel,
          s.closed
            ? this.view.category().words.outOfService
            : this.sales()
              ? this.text.seatsFree(s.free, s.seats)
              : this.text.seats(s.seats),
        ),
      };
    }),
  );

  protected readonly itemId = itemOf;
  protected readonly focused = signal<string | null>(null);
  /** The Tab key stops at one stand only. */
  protected readonly tabStop = computed(() => {
    const ids = this.stands().map((s) => s.id);
    return [this.focused(), this.view.openedId()].find((id) => id && ids.includes(id)) ?? ids[0];
  });

  /** Goes around the ground, and from the last stand to the first. */
  protected step(event: KeyboardEvent, map: Element, id: string): void {
    const ids = this.stands().map((s) => s.id);
    const last = ids.length - 1;
    const at = ids.indexOf(id);
    const after = at === last ? 0 : at + 1;
    const before = at ? at - 1 : last;
    const next = {
      ArrowRight: after,
      ArrowDown: after,
      ArrowLeft: before,
      ArrowUp: before,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined || event.altKey || event.metaKey) return;
    event.preventDefault();
    focusItem(map, ids[next]);
  }

  protected openMenu(event: MouseEvent, id: string): void {
    if (this.view.openId() === undefined || !isRightClick(event)) return;
    event.preventDefault();
    this.view.openMenu({ id, x: event.clientX, y: event.clientY });
  }

  /** Guests cannot open a stand that is out of service. A partner can. */
  protected open(stand: { id: string; closed: boolean }): void {
    if (!stand.closed || this.view.pickAny()) this.view.open(stand.id);
  }
}
