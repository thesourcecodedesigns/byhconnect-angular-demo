import { Menu, MenuItem } from '@angular/aria/menu';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

import { Icon, type IconName } from './icon';

/** One line of the menu. */
export interface ItemAction {
  label: string;
  icon: IconName;
  danger?: boolean;
  run: () => void;
}

const EDGE = 8;

/** The menu after a right click, in a native `<dialog>` at the pointer. It is open for as long as it is rendered. */
@Component({
  selector: 'byh-context-menu',
  imports: [Icon, Menu, MenuItem],
  template: `
    <dialog
      #dialog
      class="lv-context"
      [attr.aria-label]="label()"
      (contextmenu)="$event.preventDefault()"
    >
      <div ngMenu class="lv-menu" [attr.aria-label]="label()" (itemSelected)="choose($any($event))">
        @for (a of actions(); track a.label; let i = $index) {
          <button
            type="button"
            ngMenuItem
            [value]="i"
            [searchTerm]="a.label"
            [class.lv-bad]="a.danger"
          >
            <byh-icon [name]="a.icon" />{{ a.label }}
          </button>
        }
      </div>
    </dialog>
  `,
  host: {
    '(document:pointerdown)': 'outside($event)',
    '(document:wheel)': 'closed.emit(false)',
    '(window:resize)': 'closed.emit(false)',
    '(window:blur)': 'closed.emit(false)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContextMenu {
  readonly label = input.required<string>();
  readonly actions = input.required<readonly ItemAction[]>();
  /** Where the pointer was, in the window. */
  readonly point = input.required<{ x: number; y: number }>();
  /** An action was chosen. The menu must close before it runs. */
  readonly chosen = output<ItemAction>();
  /** True when the focus should go back to the item. */
  readonly closed = output<boolean>();

  private readonly page = inject(DOCUMENT).documentElement;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender({ write: () => this.show() });
  }

  protected choose(index: number): void {
    this.chosen.emit(this.actions()[index]);
  }

  private leave(event: KeyboardEvent): void {
    if (event.key !== 'Escape' && event.key !== 'Tab') return;
    event.preventDefault();
    event.stopPropagation();
    this.closed.emit(true);
  }

  protected outside(event: Event): void {
    if (!this.host.contains(event.target as Node)) this.closed.emit(false);
  }

  private show(): void {
    const dialog = this.dialog().nativeElement;
    dialog.show();
    // The menu inside stops the event, so this must hear it first.
    dialog.addEventListener('keydown', (event) => this.leave(event), { capture: true });
    const box = dialog.getBoundingClientRect();
    // Below and right of the pointer. It flips where there is no room, and never leaves the window.
    const place = (at: number, size: number, page: number) =>
      Math.max(EDGE, at + size > page - EDGE ? at - size : at);
    const { x, y } = this.point();
    // `fixed` can count from a parent instead of the window, so this moves by the difference.
    dialog.style.left = `${place(x, box.width, this.page.clientWidth) - box.x}px`;
    dialog.style.top = `${place(y, box.height, this.page.clientHeight) - box.y}px`;
    dialog.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
  }
}
