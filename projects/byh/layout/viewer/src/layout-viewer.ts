import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
  output,
} from '@angular/core';
import {
  type Layout,
  LayoutCategories,
  type LayoutCategory,
  type LayoutFloor,
  type LayoutOverrides,
  type UnitStatus,
  withOverrides,
} from '@byh/layout';

import { DesignLoader } from './design-loader';
import { type ItemMove, LAYOUT_VIEW, type LayoutPart, type LayoutView } from './layout-view';

/** Draws a layout with the design of its category. */
@Component({
  selector: 'byh-layout-viewer',
  imports: [NgComponentOutlet],
  template: `
    @if (problem(); as p) {
      <p class="message" role="alert">{{ p }}</p>
    } @else if (component()) {
      <ng-container *ngComponentOutlet="component()" />
    } @else {
      <div
        class="loading"
        role="status"
        [style.aspect-ratio]="overview() ? '100 / 88' : floor().width + ' / ' + floor().height"
      >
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
  readonly selectedId = input<string | null>(null);
  readonly problemIds = input<ReadonlySet<string>>(new Set());
  /** Lets a partner choose taken units too. */
  readonly pickAny = input(false);
  /** Items can be dragged, or moved with the arrow keys. */
  readonly editable = input(false);
  /** A photo to trace over. It is never part of the layout. */
  readonly backdrop = input<string | null>(null);

  /** The unit or landmark that was chosen, or null after a click on empty floor while editing. */
  readonly pick = output<string | null>();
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

  move(move: ItemMove): void {
    this.moved.emit(move);
  }

  open(floorId: string): void {
    this.floorIdChange.emit(floorId);
  }
}
