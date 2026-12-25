import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  ALL_IN_SERVICE,
  LAYOUT_VERSION,
  type Layout,
  LayoutCategories,
  type LayoutCategory,
  type LayoutFloor,
  type LayoutOverrides,
  type OutOfService,
  type UnitStatus,
  isOutOfService,
  placementOf,
  withOverrides,
} from '@byh/layout';

import { DesignLoader } from './design-loader';
import {
  type ItemBox,
  type ItemMenu,
  type ItemMove,
  LAYOUT_VIEW,
  type LayoutPart,
  type LayoutView,
} from './layout-view';
import { ZoomFrame } from './zoom-frame';

/** Draws a layout with the design of its category. */
@Component({
  selector: 'byh-layout-viewer',
  imports: [NgComponentOutlet, ZoomFrame],
  template: `
    @if (problem(); as p) {
      <p class="message" role="alert">{{ p }}</p>
    } @else if (component()) {
      <byh-zoom-frame
        [ratio]="ratio()"
        [smallest]="smallest()"
        [shows]="overview() ? '' : floor().id"
        (pinched)="pinches.update(next)"
      >
        <ng-container *ngComponentOutlet="component()" />
      </byh-zoom-frame>
      @if (showsOut()) {
        <p class="key">
          <svg viewBox="0 0 10 10" aria-hidden="true">
            <rect x="0.5" y="0.5" width="9" height="9" rx="2.4" />
            <path d="M2 2L8 8M8 2L2 8" />
          </svg>
          <span>{{ category().words.outOfService }}</span>
        </p>
      }
    } @else {
      <div class="loading" role="status" [style.aspect-ratio]="ratio()">
        <span>Loading the layout</span>
      </div>
    }
  `,
  styleUrl: './layout-viewer.scss',
  providers: [{ provide: LAYOUT_VIEW, useExisting: forwardRef(() => LayoutViewer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutViewer implements LayoutView {
  private readonly categories = inject(LayoutCategories);
  private readonly loader = inject(DesignLoader);

  /** The ID of a category the app listed with `provideLayouts`. */
  readonly categoryId = input.required<string>({ alias: 'category' });
  /** Settings of the category to replace here only. */
  readonly config = input<LayoutOverrides>({});
  readonly layout = input.required<Layout>();
  /** The floor, level or stand to show. The first one when it is empty or unknown. */
  readonly floorId = input('');
  readonly part = input<LayoutPart>('auto');
  /** What is free, chosen or taken, by unit ID. A unit that is not listed is free. */
  readonly statuses = input<Record<string, UnitStatus> | null>(null);
  /** What is broken or under repair, such as a damaged seat or a whole stand. */
  readonly outOfService = input<OutOfService>(ALL_IN_SERVICE);
  readonly selectedId = input<string | null>(null);
  /** While editing: several items that are selected together. */
  readonly selectedIds = input<ReadonlySet<string>>(new Set());
  /** While editing: every click adds an item or takes it away, without holding Shift. */
  readonly selectMany = input(false);
  /** The item or stand whose popover is open. Leave it out when items open neither a popover nor a menu. */
  readonly openId = input<string | null>();
  readonly problemIds = input<ReadonlySet<string>>(new Set());
  /** Lets a partner choose taken units too. */
  readonly pickAny = input(false);
  /** Items can be dragged, or moved with the arrow keys once they are selected. */
  readonly editable = input(false);
  /** A photo to trace over. It is never part of the layout. */
  readonly backdrop = input<string | null>(null);

  /** The unit or landmark that was chosen, or null after a click on empty floor while editing. */
  readonly pick = output<string | null>();
  /** While editing, an item must join the selection or leave it. */
  readonly toggled = output<string>();
  /** While editing, a box was drawn around items. */
  readonly boxed = output<ItemBox>();
  /** While editing, a unit or landmark was clicked without dragging it, or Enter was pressed on it. */
  readonly opened = output<string>();
  /** An item or stand was right clicked. Only sent while `openId` is set, so that others keep the menu of the browser. */
  readonly menu = output<ItemMenu>();
  /** Somebody chose a stand. The app decides whether to open it. */
  readonly floorIdChange = output<string>();
  readonly moved = output<ItemMove>();

  private readonly found = computed(() => {
    const base = this.categories.get(this.categoryId());
    return base && withOverrides(base, this.config());
  });
  /** Only read by a design, which is drawn once there is no problem. */
  readonly category = computed(() => this.found() as LayoutCategory);
  readonly openedId = computed(
    () => this.layout().floors.find((f) => f.id === this.floorId())?.id ?? null,
  );
  readonly floor = computed(
    () =>
      (this.layout().floors.find((f) => f.id === this.floorId()) ??
        this.layout().floors[0]) as LayoutFloor,
  );
  readonly overview = computed(
    () =>
      !!this.floor()?.stand &&
      (this.part() === 'overview' || (this.part() === 'auto' && !this.openedId())),
  );

  /** Goes up when two fingers start to zoom, so that a design can stop a drag. */
  readonly pinches = signal(0);
  protected readonly next = (n: number): number => n + 1;
  protected readonly ratio = computed(() =>
    this.overview() ? 100 / 88 : this.floor().width / placementOf(this.floor()).height,
  );
  /** The smallest item on show, as a part of the width of the drawing. */
  protected readonly smallest = computed(() => {
    if (!this.overview())
      return (
        Math.min(...this.floor().units.map((u) => Math.min(u.w, u.h)), this.floor().width) /
        this.floor().width
      );
    const { floors } = this.layout();
    const upper = floors.filter((f) => f.stand?.ring === 'upper').length;
    // About how wide a stand is on the stadium map, which is 100 wide.
    return Math.min(0.1, (2 * Math.PI * 0.3) / Math.max(1, upper, floors.length - upper));
  });

  /** Explains the cross while something in view has one. */
  protected readonly showsOut = computed(() => {
    const out = this.outOfService();
    const floor = this.floor();
    // The stadium map writes it on the stand.
    return !this.overview() && floor.units.some((u) => isOutOfService(out, floor.id, u.unitId));
  });

  private readonly state = computed(() => {
    const category = this.found();
    return category ? this.loader.state(category.design.view)() : 'loading';
  });
  protected readonly component = computed(() => {
    const state = this.state();
    return typeof state === 'string' ? null : state;
  });
  protected readonly problem = computed(() => {
    const category = this.found();
    if (!category) return `There is no layout design for “${this.categoryId()}”.`;
    if (this.layout().schemaVersion > LAYOUT_VERSION)
      return 'This layout was saved by a newer version of the app. Open this page again to update it.';
    if (category.viewType !== this.layout().viewType)
      return `This layout does not fit “${this.categoryId()}”.`;
    if (!this.layout().floors.length) return 'Nothing is drawn yet.';
    return this.state() === 'failed'
      ? 'The layout could not be loaded. Check your connection, then open this page again.'
      : null;
  });

  constructor() {
    this.loader.forgetFailures();
  }

  choose(id: string | null): void {
    this.pick.emit(id);
  }

  toggle(id: string): void {
    this.toggled.emit(id);
  }

  chooseMany(box: ItemBox): void {
    this.boxed.emit(box);
  }

  openItem(id: string): void {
    this.opened.emit(id);
  }

  openMenu(menu: ItemMenu): void {
    this.menu.emit(menu);
  }

  move(move: ItemMove): void {
    this.moved.emit(move);
  }

  open(floorId: string): void {
    this.floorIdChange.emit(floorId);
  }
}
