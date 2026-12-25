import { DOCUMENT, NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  type TemplateRef,
  ViewEncapsulation,
  computed,
  contentChildren,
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
  LAYOUT_VERSION,
  type Layout,
  LayoutCategories,
  type LayoutCategory,
  type LayoutFloor,
  LayoutHistory,
  type LayoutOverrides,
  type LayoutProblem,
  type OutOfService,
  type ServiceTarget,
  checkLayout,
  putBack,
  restoreService,
  takeOut,
  withOverrides,
} from '@byh/layout';
import { DesignLoader } from '@byh/layout/viewer';

import { ItemActions, ItemForm, type ItemKind } from './item-form';
import { LAYOUT_EDITING, type LayoutEditing } from './layout-editing';
import { LayoutStart } from './layout-start';

let count = 0;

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
 * Content marked `editorStatus` is shown beside the undo buttons. A `byhItemForm` or `byhItemActions` template
 * replaces a part of the popover. Other content goes above the checks.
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

  /** Shown on the drawing. The right-click menu and `<byh-out-of-service>` change it. */
  readonly outOfService = model<OutOfService>(ALL_IN_SERVICE);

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
  private readonly selection = signal<readonly string[]>([]);
  readonly selectedId = computed(() =>
    this.selection().length === 1 ? this.selection()[0] : null,
  );
  readonly group = computed<ReadonlySet<string>>(() => {
    if (this.selection().length < 2) return new Set();
    // Undo can take some of them away.
    const { units, landmarks } = this.floor();
    const there = new Set([...units.map((u) => u.unitId), ...landmarks.map((l) => l.id)]);
    return new Set(this.selection().filter((id) => there.has(id)));
  });
  readonly selectMany = signal(false);
  readonly unit = computed(
    () => this.floor().units.find((u) => u.unitId === this.selectedId()) ?? null,
  );
  readonly landmark = computed(
    () => this.floor().landmarks.find((l) => l.id === this.selectedId()) ?? null,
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
  readonly undoMessage = signal<(() => void) | null>(null);
  readonly refusal = signal<string | null>(null);
  readonly refusalId = `byh-refusal-${count++}`;
  readonly forms = contentChildren<ItemForm<ItemKind>>(ItemForm);
  readonly actions = contentChildren<ItemActions<ItemKind>>(ItemActions);
  readonly phone = signal(false);

  private readonly opened = signal<'item' | 'stand' | null>(null);
  readonly menuAt = signal<{ x: number; y: number } | null>(null);
  readonly turn = signal(0);
  readonly openKind = computed<ItemKind | null>(() => {
    if (this.phone() || !this.opened() || !this.layout()) return null;
    if (this.opened() === 'stand') return this.floor().stand ? 'stand' : null;
    if (this.landmark()) return 'landmark';
    const shape = this.unit()?.shape;
    if (!shape) return null;
    return shape === 'seat' || shape === 'space' ? shape : 'table';
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly question = signal<Question | null>(null);

  private last: Layout | null = null;
  readonly history = new LayoutHistory(
    () => this.layout()!,
    (next) => {
      this.last = next;
      this.hush();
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
    // Saving it here would lose what is new in it.
    if (layout && layout.schemaVersion > LAYOUT_VERSION)
      return 'This layout was saved by a newer version of the app. Open this page again to update it.';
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
    this.selection.set(id ? [id] : []);
    if (!id) this.close();
    this.hush();
  }

  toggle(id: string): void {
    const list = this.selection();
    this.selectAll(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  selectAll(ids: readonly string[], add = false): void {
    this.close();
    this.hush();
    this.selection.update((list) => [...new Set(add ? [...list, ...ids] : ids)]);
  }

  open(id: string): void {
    this.select(id);
    this.opened.set('item');
    this.menuAt.set(null);
    this.turn.update((n) => n + 1);
  }

  openStand(floorId: string): void {
    this.openFloor(floorId);
    this.opened.set('stand');
    this.menuAt.set(null);
    this.turn.update((n) => n + 1);
  }

  openMenu(kind: 'item' | 'stand', id: string, at: { x: number; y: number }): void {
    if (kind === 'stand') this.openFloor(id);
    else if (!this.group().has(id)) this.select(id);
    this.opened.set(kind);
    this.menuAt.set(at);
  }

  close(): void {
    this.opened.set(null);
    this.menuAt.set(null);
    this.refusal.set(null);
  }

  disable(target: ServiceTarget): void {
    this.outOfService.update((out) => takeOut(out, target));
  }

  enable(target: ServiceTarget): void {
    this.outOfService.update((out) => putBack(out, target));
  }

  restoreService(before: OutOfService, target: ServiceTarget): void {
    this.outOfService.update((out) => restoreService(out, before, target));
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

  say(message: string, undo?: () => void): void {
    this.message.set(message);
    this.undoMessage.set(undo ?? null);
  }

  refuse(message: string): void {
    if (this.openKind() && !this.menuAt()) this.refusal.set(message);
    else this.say(message);
  }

  private hush(): void {
    this.message.set(null);
    this.undoMessage.set(null);
    this.refusal.set(null);
  }
}
