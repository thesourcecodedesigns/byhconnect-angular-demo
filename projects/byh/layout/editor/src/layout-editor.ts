import { DOCUMENT, NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  type TemplateRef,
  ViewEncapsulation,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ALL_IN_SERVICE,
  type Layout,
  LayoutCategories,
  type LayoutCategory,
  type LayoutFloor,
  LayoutHistory,
  type LayoutOverrides,
  type LayoutProblem,
  type OutOfService,
  checkLayout,
  withOverrides,
} from '@byh/layout';
import { DesignLoader } from '@byh/layout/viewer';

import { LAYOUT_EDITING, type LayoutEditing } from './layout-editing';
import { LayoutStart } from './layout-start';

interface Question {
  title: string;
  body: string;
  action: string;
  yes: () => void;
}

/**
 * Draws and changes a layout with the tools of its category. Every change goes out through `layout`
 * at once. While `layout` is null, it offers the templates of the category.
 *
 * Content marked `editorStatus` is shown beside the undo buttons. Other content goes above the checks.
 */
@Component({
  selector: 'byh-layout-editor',
  imports: [LayoutStart, NgComponentOutlet],
  template: `
    @if (trouble(); as t) {
      <p class="lv-note" role="alert">{{ t }}</p>
    } @else if (!layout()) {
      <byh-layout-start [category]="category()" (started)="layout.set($event)" />
    } @else if (tools()) {
      <ng-container *ngComponentOutlet="tools()" />
    } @else {
      <p class="lv-muted" role="status">Loading the editor</p>
    }
    <ng-template #status><ng-content select="[editorStatus]" /></ng-template>
    <ng-template #extra><ng-content /></ng-template>
    <dialog #dialog class="lv-dialog" aria-labelledby="lv-question" (close)="question.set(null)">
      @if (question(); as q) {
        <h2 id="lv-question">{{ q.title }}</h2>
        <p>{{ q.body }}</p>
        <div class="lv-row">
          <button type="button" class="lv-btn" (click)="dialog.close()">Cancel</button>
          <button type="button" class="lv-btn lv-btn--strong" (click)="q.yes(); dialog.close()">
            {{ q.action }}
          </button>
        </div>
      }
    </dialog>
  `,
  styleUrl: './layout-editor.scss',
  // The tools of every design share these styles. All names start with lv-.
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: LAYOUT_EDITING, useExisting: forwardRef(() => LayoutEditor) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutEditor implements Omit<LayoutEditing, 'layout'> {
  private readonly categories = inject(LayoutCategories);
  private readonly loader = inject(DesignLoader);

  /** The ID of a category the app listed with `provideLayouts`. */
  readonly categoryId = input.required<string>({ alias: 'category' });
  /** Settings of the category to replace here only. */
  readonly config = input<LayoutOverrides>({});
  readonly layout = model<Layout | null>(null);
  /** What the app found wrong, such as a table with upcoming bookings. Shown after the drawing's own problems. */
  readonly extraProblems = input<readonly LayoutProblem[]>([]);

  /** Shown on the drawing. `<byh-out-of-service>` changes it. */
  readonly outOfService = input<OutOfService>(ALL_IN_SERVICE);

  private readonly found = computed(() => {
    const base = this.categories.get(this.categoryId());
    return base && withOverrides(base, this.config());
  });
  readonly category = computed(() => this.found() as LayoutCategory);

  private readonly openId = signal('');
  // The tools are only drawn while there is a layout.
  readonly floor = computed(() => {
    const floors = this.layout()?.floors ?? [];
    return (floors.find((f) => f.id === this.openId()) ?? floors[0]) as LayoutFloor;
  });
  private readonly chosen = signal<string | null>(null);
  readonly selectedId = this.chosen.asReadonly();
  readonly unit = computed(
    () => this.floor().units.find((u) => u.unitId === this.chosen()) ?? null,
  );
  readonly landmark = computed(
    () => this.floor().landmarks.find((l) => l.id === this.chosen()) ?? null,
  );
  readonly problems = computed(() => {
    const layout = this.layout();
    return layout ? [...checkLayout(layout, this.category().limits), ...this.extraProblems()] : [];
  });
  readonly problemIds = computed(
    () => new Set(this.problems().flatMap((p) => (p.itemId ? [p.itemId] : []))),
  );

  readonly status = viewChild.required<TemplateRef<unknown>>('status');
  readonly extra = viewChild.required<TemplateRef<unknown>>('extra');
  readonly message = signal<string | null>(null);
  readonly phone = signal(false);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly question = signal<Question | null>(null);

  private last: Layout | null = null;
  readonly history = new LayoutHistory(
    () => this.layout()!,
    (next) => {
      this.last = next;
      this.message.set(null);
      this.layout.set(next);
    },
  );

  private readonly state = computed(() => {
    const edit = this.found()?.design.edit;
    return edit ? this.loader.state(edit)() : 'loading';
  });
  protected readonly tools = computed(() => {
    const state = this.state();
    return typeof state === 'string' ? null : state;
  });
  protected readonly trouble = computed(() => {
    const category = this.found();
    if (!category?.design.edit) return `There is no layout editor for “${this.categoryId()}”.`;
    const layout = this.layout();
    if (layout && (layout.viewType !== category.viewType || !layout.floors.length))
      return `This layout does not fit “${this.categoryId()}”.`;
    return this.state() === 'failed'
      ? 'The editor could not be loaded. Check your connection, then open this page again.'
      : null;
  });

  constructor() {
    this.loader.forgetFailures();

    const narrow = inject(DOCUMENT).defaultView?.matchMedia?.('(max-width: 47.99rem)');
    if (narrow) {
      const update = () => this.phone.set(narrow.matches);
      update();
      narrow.addEventListener('change', update);
      inject(DestroyRef).onDestroy(() => narrow.removeEventListener('change', update));
    }

    // Undo steps belong to one drawing, so another one from the app starts without any.
    effect(() => {
      const layout = this.layout();
      if (layout === this.last) return;
      const same = JSON.stringify(layout) === JSON.stringify(this.last);
      this.last = layout;
      if (same) return;
      untracked(() => {
        this.history.clear();
        this.select(null);
      });
    });
  }

  select(id: string | null): void {
    this.chosen.set(id);
    this.message.set(null);
  }

  openFloor(id: string): void {
    this.openId.set(id);
    this.select(null);
  }

  edit(change: (floor: LayoutFloor, layout: Layout) => void): void {
    this.history.editFloor(this.floor().id, change);
  }

  commit(change: (layout: Layout) => void): void {
    this.history.commit(change);
  }

  removeFloor(title: string, action: string): void {
    const { id, units } = this.floor();
    const yes = () => {
      this.commit((d) => void (d.floors = d.floors.filter((f) => f.id !== id)));
      this.openFloor('');
    };
    if (!units.length) return yes();
    const { one, many } = this.category().words;
    const things = units.length === 1 ? `one ${one} is` : `${units.length} ${many} are`;
    this.question.set({ title, action, yes, body: `Its ${things} removed. You can undo this.` });
    this.dialog().nativeElement.showModal();
  }

  say(message: string): void {
    this.message.set(message);
  }
}
