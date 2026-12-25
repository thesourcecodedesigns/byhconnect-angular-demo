import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  type ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { layoutText } from '@byh/layout';

import { besideAnchor } from './beside-anchor';

let count = 0;

/**
 * A native, non-modal `<dialog>` beside something on the page. It is open for as long as it is rendered, and
 * the page behind it stays in use.
 *
 * Content marked `popoverTitle` names it for screen readers. Content marked `popoverActions` goes below the rest.
 */
@Component({
  selector: 'byh-layout-popover',
  template: `
    <dialog #dialog [attr.aria-labelledby]="titleId" (keydown.escape)="escape($event)">
      <header>
        <div #title class="title" tabindex="-1" [id]="titleId">
          <ng-content select="[popoverTitle]" />
        </div>
        <button type="button" class="close" [attr.aria-label]="text.close" (click)="closed.emit()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" /></svg>
        </button>
      </header>
      <div #body class="body"><ng-content /></div>
      <ng-content select="[popoverActions]" />
    </dialog>
  `,
  styleUrl: './layout-popover.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutPopover {
  private readonly document = inject(DOCUMENT);
  protected readonly text = layoutText('popover', () => ({
    close: $localize`:@@layout.popover.close:Close`,
  }));
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  protected readonly titleId = `byh-popover-${count++}`;

  /** Finds what the popover belongs to. It is asked again all the time, so the popover follows it. */
  readonly anchor = input.required<() => Element | null>();
  /** Change it when the popover moves on to something else, to put the focus in the first field again. */
  readonly turn = input<unknown>();
  /** Somebody pressed Esc or the close button. Stop rendering the popover then. */
  readonly closed = output<void>();

  private frame = 0;

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      this.turn();
      afterNextRender({ write: () => this.start() }, { injector });
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  /** Saves what is being typed. Fields only send their value when they lose the focus. */
  settle(): void {
    const active = this.document.activeElement;
    if (active instanceof HTMLElement && this.body().nativeElement.contains(active)) active.blur();
  }

  protected escape(event: Event): void {
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    this.settle();
    this.closed.emit();
  }

  private start(): void {
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.show();
    this.anchor()()?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    cancelAnimationFrame(this.frame);
    this.follow();
    this.focus();
  }

  /** A touch screen would cover the drawing with its keyboard, so there the title gets the focus. */
  private focus(): void {
    const touch = this.document.defaultView?.matchMedia?.('(pointer: coarse)').matches;
    const field = this.body().nativeElement.querySelector<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    );
    const target = touch || !field ? this.title().nativeElement : field;
    target.focus({ preventScroll: true });
    if (target instanceof HTMLInputElement) target.select();
  }

  /** Scrolling, resizing, dragging and undo all move the anchor, so its place is compared in every frame. */
  private follow(): void {
    const dialog = this.dialog().nativeElement;
    const anchor = this.anchor()();
    if (anchor) {
      const box = dialog.getBoundingClientRect();
      const { clientWidth, clientHeight } = this.document.documentElement;
      const to = besideAnchor(anchor.getBoundingClientRect(), box, {
        width: clientWidth,
        height: clientHeight,
      });
      // `fixed` can count from a parent instead of the window, so this moves by the difference.
      const dx = to.x - box.x;
      const dy = to.y - box.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        dialog.style.left = `${(parseFloat(dialog.style.left) || 0) + dx}px`;
        dialog.style.top = `${(parseFloat(dialog.style.top) || 0) + dy}px`;
      }
    }
    this.frame = requestAnimationFrame(() => this.follow());
  }
}
