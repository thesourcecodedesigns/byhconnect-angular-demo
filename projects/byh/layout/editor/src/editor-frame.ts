import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  type TemplateRef,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  type Landmark,
  type LayoutProblem,
  type LayoutUnit,
  type ServiceTarget,
  allUnits,
  moveItems,
  resizeItem,
  turnItem,
} from '@byh/layout';
import { LayoutPopover } from '@byh/layout/popover';
import { type ItemMenu, type ItemMove, LayoutViewer } from '@byh/layout/viewer';

import { ContextMenu, type ItemAction } from './context-menu';
import { ChoiceField, NumberField, TextField } from './fields';
import { EDGES, GroupEditing } from './group-editing';
import { Icon } from './icon';
import type { ItemFormContext, ItemKind, OpenItem } from './item-form';
import { LAYOUT_EDITING } from './layout-editing';
import { Menu } from './menu';

/** "Table 5" in the middle of a sentence. */
const lower = (title: string): string => title[0].toLowerCase() + title.slice(1);

/**
 * What every editor looks like: a bar, the drawing or a list, panels beside it, and a popover for what is open.
 * The tools of a design fill it with templates: `bar`, `add`, `list` for a phone, `place` for the open floor and
 * `panels`. In the popover, `item` has the fields of a unit and `itemActions` its buttons, and `stand` and
 * `standActions` are the same for a stand.
 */
@Component({
  selector: 'byh-editor-frame',
  imports: [
    ChoiceField,
    ContextMenu,
    Icon,
    LayoutPopover,
    LayoutViewer,
    Menu,
    NgTemplateOutlet,
    NumberField,
    TextField,
    Toolbar,
    ToolbarWidget,
  ],
  templateUrl: './editor-frame.html',
  providers: [GroupEditing],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class EditorFrame {
  protected readonly editing = inject(LAYOUT_EDITING);
  protected readonly group = inject(GroupEditing);
  protected readonly edges = EDGES;
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** The unit or stand that is open. The frame looks after landmarks itself. */
  readonly open = input<OpenItem | null>(null);

  readonly unitMoved = output<ItemMove>();
  /** The Delete key was pressed on a unit. */
  readonly unitRemoved = output<void>();

  /** Several units, or their rows, must be copied. */
  readonly unitsCopied = output<readonly LayoutUnit[]>();

  protected readonly bar = contentChild.required<TemplateRef<unknown>>('bar');
  protected readonly add = contentChild<TemplateRef<unknown>>('add');
  protected readonly list = contentChild.required<TemplateRef<unknown>>('list');
  protected readonly item = contentChild<TemplateRef<unknown>>('item');
  protected readonly itemActions = contentChild<TemplateRef<unknown>>('itemActions');
  protected readonly stand = contentChild<TemplateRef<unknown>>('stand');
  protected readonly standActions = contentChild<TemplateRef<unknown>>('standActions');
  protected readonly place = contentChild.required<TemplateRef<unknown>>('place');
  protected readonly panels = contentChild.required<TemplateRef<unknown>>('panels');

  private readonly landmarkForm = viewChild<TemplateRef<unknown>>('landmarkForm');
  private readonly landmarkActions = viewChild<TemplateRef<unknown>>('landmarkActions');
  private readonly shown = viewChild(LayoutPopover);
  /** Fields name it as their description. */
  protected readonly refusalId = this.editing.refusalId;

  private readonly openItem = computed<OpenItem | null>(() => {
    const landmark = this.editing.landmark();
    if (this.editing.openKind() !== 'landmark' || !landmark) return this.open();
    return {
      title: landmark.label,
      item: landmark,
      menu: [
        { label: 'Turn', icon: 'turn', run: () => this.turnLandmark(landmark.id) },
        {
          label: `Remove ${landmark.label}`,
          icon: 'remove',
          danger: true,
          run: () => this.removeLandmark(landmark.id),
        },
      ],
      edit: (patch: Partial<Landmark>) => this.editLandmark(landmark.id, patch),
    };
  });
  protected readonly popover = computed(() => {
    const kind = this.editing.openKind();
    const open = this.openItem();
    if (!kind || !open || this.editing.menuAt()) return null;
    const context: ItemFormContext = {
      $implicit: open.item,
      edit: (patch) => open.edit(patch),
      close: () => this.closePopover(),
    };
    const own = {
      landmark: { form: this.landmarkForm(), actions: this.landmarkActions() },
      stand: { form: this.stand(), actions: this.standActions() },
    }[kind as string] ?? { form: this.item(), actions: this.itemActions() };
    const forKind = (x: { kind: () => ItemKind }) => x.kind() === kind;
    return {
      title: open.title,
      context,
      form: this.editing.forms().find(forKind)?.template ?? own.form ?? null,
      actions: this.editing.actions().find(forKind)?.template ?? own.actions ?? null,
    };
  });

  protected readonly menu = computed(() => {
    const kind = this.editing.openKind();
    const at = this.editing.menuAt();
    if (at && this.group.on() && kind !== 'stand')
      return { title: this.group.title(), at, actions: this.groupActions() };
    const open = this.openItem();
    if (!kind || !at || !open) return null;
    const { title } = open;
    const edit: ItemAction = {
      label: `Edit ${kind === 'seat' || kind === 'table' ? lower(title) : title}`,
      icon: 'edit',
      run: () => {
        if (kind === 'stand') this.editing.openStand(this.editing.floor().id);
        else this.editing.open(this.editing.selectedId()!);
      },
    };
    return {
      title,
      at,
      actions: [edit, ...this.serviceActions(kind, title), ...(open.menu ?? [])],
    };
  });

  /** Asked in every frame, because a change can draw the item again. */
  protected readonly anchor = (): HTMLElement | null => {
    const area = this.editing.openKind() === 'stand' ? '.lv-ground' : '.lv-canvas';
    return (
      this.host.querySelector<HTMLElement>(`${area} .selected`) ??
      this.host.querySelector<HTMLElement>(area)
    );
  };

  protected readonly standProblems = computed(
    () => new Set(this.editing.problems().map((p) => p.floorId)),
  );
  protected readonly total = computed(() => allUnits(this.editing.layout()).length);

  /** A photo to trace over. It stays in memory only. Guests never see it. */
  protected readonly photo = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearPhoto());

    // The focus would be lost with a popover whose item is removed.
    let wasOpen = false;
    effect(() => {
      const open = !!this.popover();
      if (wasOpen && !open) this.keepFocus();
      wasOpen = open;
    });
  }

  protected openProblem(p: LayoutProblem): void {
    this.editing.openFloor(p.floorId);
    if (p.itemId) this.editing.open(p.itemId);
  }

  /** The pointer went down on an item, or on empty floor. It may be the start of a drag, so nothing opens yet. */
  protected press(id: string | null): void {
    // This must be saved to the item that was open, not to the next one.
    this.shown()?.settle();
    if (id !== this.editing.selectedId()) this.editing.close();
    this.editing.select(id);
  }

  protected openMenu(kind: 'item' | 'stand', { id, x, y }: ItemMenu): void {
    this.shown()?.settle();
    this.editing.openMenu(kind, id, { x, y });
  }

  protected closeMenu(refocus: boolean): void {
    const item = this.anchor();
    this.editing.close();
    if (refocus) item?.focus({ preventScroll: true });
  }

  protected run(action: ItemAction): void {
    this.closeMenu(true);
    action.run();
    this.keepFocus();
  }

  /** Takes something out of service, or puts it back when it is `off`, and offers to undo that. */
  private setService(name: string, off: boolean, target: ServiceTarget, verb = 'is'): void {
    const before = this.editing.outOfService();
    if (off) this.editing.enable(target);
    else this.editing.disable(target);
    const { outOfService } = this.editing.category().words;
    const title = name[0].toUpperCase() + name.slice(1);
    const say = (inUse: boolean, undo?: () => void) =>
      this.editing.say(
        `${title} ${verb} ${inUse ? 'in use again' : outOfService}. This counts at once.`,
        undo,
      );
    say(off, () => {
      this.editing.restoreService(before, target);
      say(!off);
      this.keepFocus();
    });
  }

  /** For several items: disables all of them, or enables them when all are out. */
  protected serviceGroup(): void {
    const off = this.group.out();
    const { units } = this.editing.outOfService();
    const { one, many } = this.editing.category().words;
    // Items that were out before keep their own reason.
    const ids = this.group.unitIds().filter((id) => off || !Object.hasOwn(units, id));
    const n = this.group.unitIds().length;
    this.setService(`${n} ${n === 1 ? one : many}`, off, { units: ids }, n === 1 ? 'is' : 'are');
  }

  protected removeGroup(): void {
    this.group.remove();
    this.keepFocus();
  }

  protected copyGroup(): void {
    this.unitsCopied.emit(this.group.units());
  }

  protected clearGroup(): void {
    this.editing.select(null);
    this.keepFocus();
  }

  private groupActions(): ItemAction[] {
    const title = this.group.title();
    return [
      ...(this.group.canDisable()
        ? [
            {
              label: this.group.out() ? 'Enable all' : 'Disable all',
              icon: this.group.out() ? ('check' as const) : ('ban' as const),
              run: () => this.serviceGroup(),
            },
          ]
        : []),
      ...(this.group.units().length
        ? [
            {
              label: this.group.rows().length ? 'Copy rows' : 'Copy',
              icon: 'copy' as const,
              run: () => this.copyGroup(),
            },
          ]
        : []),
      {
        label: `Remove ${title}`,
        icon: 'remove',
        danger: true,
        run: () => this.removeGroup(),
      },
    ];
  }

  protected selectMany(on: boolean): void {
    this.editing.selectMany.set(on);
    if (on) this.shown()?.settle();
    this.editing.close();
  }

  protected toggle(id: string): void {
    this.shown()?.settle();
    this.editing.toggle(id);
  }

  /** Disables what was right clicked, or enables it again. For a seat, also its whole row. */
  private serviceActions(kind: ItemKind, title: string): ItemAction[] {
    if (kind === 'landmark') return [];
    const { units, floors } = this.editing.outOfService();
    const floor = this.editing.floor();
    const choice = (name: string, off: boolean, target: ServiceTarget): ItemAction => ({
      label: `${off ? 'Enable' : 'Disable'} ${name}`,
      icon: off ? 'check' : 'ban',
      run: () => this.setService(name, off, target),
    });
    // While the whole floor is out, one seat of it cannot be used either way.
    if (kind === 'stand' || Object.hasOwn(floors, floor.id))
      return [choice(floor.label, Object.hasOwn(floors, floor.id), { floors: [floor.id] })];

    const isOff = (id: string) => Object.hasOwn(units, id);
    const unit = this.editing.unit()!;
    const one = choice(
      kind === 'seat'
        ? `${this.editing.category().words.one} ${unit.label}`
        : kind === 'table'
          ? lower(title)
          : title,
      isOff(unit.unitId),
      { units: [unit.unitId] },
    );
    if (kind !== 'seat') return [one];
    const ids = floor.units.filter((u) => u.row === unit.row).map((u) => u.unitId);
    const allOff = ids.every(isOff);
    // Seats that were out before keep their own reason.
    return [
      one,
      choice(lower(title), allOff, { units: allOff ? ids : ids.filter((id) => !isOff(id)) }),
    ];
  }

  protected closePopover(): void {
    this.shown()?.settle();
    const item = this.anchor();
    this.editing.close();
    item?.focus({ preventScroll: true });
  }

  protected move(m: ItemMove): void {
    if (m.ids) this.editing.edit((f) => moveItems(f, m.ids!, m.dx, m.dy));
    else if (this.editing.floor().landmarks.some((l) => l.id === m.id))
      this.editing.edit((f) => {
        const landmark = f.landmarks.find((l) => l.id === m.id)!;
        landmark.x += m.dx;
        landmark.y += m.dy;
      });
    else this.unitMoved.emit(m);
  }

  protected editLandmark(id: string, patch: Partial<Landmark>): void {
    this.editing.edit((f) =>
      resizeItem(
        f.landmarks.find((l) => l.id === id)!,
        f,
        patch,
      ),
    );
  }

  protected turnLandmark(id: string): void {
    this.editing.edit((f) =>
      turnItem(
        f.landmarks.find((l) => l.id === id)!,
        f,
      ),
    );
  }

  protected removeLandmark(id: string): void {
    this.editing.edit((f) => void (f.landmarks = f.landmarks.filter((l) => l.id !== id)));
    this.editing.select(null);
  }

  protected openPhoto(field: HTMLInputElement): void {
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.editing.say('Choose a photo, such as a JPG or PNG file.');
      return;
    }
    this.clearPhoto();
    this.photo.set(URL.createObjectURL(file));
  }

  protected clearPhoto(): void {
    const url = this.photo();
    if (url) URL.revokeObjectURL(url);
    this.photo.set(null);
  }

  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    // With two editors on a page, only the one in use answers.
    const editor = target.closest('byh-layout-editor');
    if (editor && !editor.contains(this.host)) return;
    if (event.key === 'Escape' && this.popover() && target.closest('byh-layout-viewer')) {
      this.closePopover();
      return;
    }
    // The arrow keys then go from item to item again.
    const onDrawing = !!target.closest('.lv-canvas byh-layout-viewer');
    if (event.key === 'Escape' && onDrawing && !this.menu()) this.editing.select(null);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const { history } = this.editing;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) history.redo();
      else history.undo();
    } else if (event.ctrlKey && !event.shiftKey && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      history.redo();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && onDrawing) {
      event.preventDefault();
      this.editing.selectAll(this.editing.floor().units.map((u) => u.unitId));
    } else if (/^(Delete|Backspace)$/.test(event.key) && target.closest('byh-layout-viewer')) {
      if (this.group.on()) {
        event.preventDefault();
        this.removeGroup();
        return;
      }
      const landmark = this.editing.landmark();
      if (!landmark && !this.editing.unit()) return;
      event.preventDefault();
      if (landmark) this.removeLandmark(landmark.id);
      else this.unitRemoved.emit();
      this.keepFocus();
    }
  }

  /** Focuses the drawing if what had the focus is gone after the next render. */
  private keepFocus(): void {
    const write = () => {
      const { activeElement, body } = this.host.ownerDocument;
      if (!activeElement || activeElement === body)
        this.host.querySelector<HTMLElement>('.lv-canvas')?.focus({ preventScroll: true });
    };
    afterNextRender({ write }, { injector: this.injector });
  }
}
