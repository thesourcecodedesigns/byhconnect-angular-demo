import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  Injector,
  input,
  output,
  signal,
} from '@angular/core';

import type { Choice } from './fields';

/** A button that opens a short list of things to add. */
@Component({
  selector: 'byh-menu',
  template: `
    <button
      type="button"
      class="lv-btn"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      (click)="toggle()"
      (keydown.arrowdown)="$event.preventDefault(); show()"
    >
      <ng-content />
    </button>
    @if (open()) {
      <div class="lv-menu" role="menu">
        @for (c of choices(); track c.id) {
          <button type="button" role="menuitem" tabindex="-1" (click)="choose(c.id)">
            {{ c.label }}
          </button>
        }
      </div>
    }
  `,
  host: {
    '(keydown.escape)': 'close()',
    '(keydown.tab)': 'open.set(false)',
    '(keydown.arrowdown)': 'step($event, 1)',
    '(keydown.arrowup)': 'step($event, -1)',
    '(document:pointerdown)': 'outside($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu {
  readonly choices = input.required<readonly Choice[]>();
  readonly chosen = output<string>();
  protected readonly open = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  protected show(): void {
    this.open.set(true);
    afterNextRender({ write: () => this.items()[0]?.focus() }, { injector: this.injector });
  }

  protected close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.host.querySelector('button')?.focus();
  }

  protected choose(id: string): void {
    this.close();
    this.chosen.emit(id);
  }

  protected step(event: Event, by: 1 | -1): void {
    const items = this.items();
    const at = items.indexOf(event.target as HTMLElement);
    if (at < 0) return;
    event.preventDefault();
    items[(at + by + items.length) % items.length].focus();
  }

  protected outside(event: Event): void {
    if (!this.host.contains(event.target as Node)) this.open.set(false);
  }

  private items(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>('[role=menuitem]')];
  }
}
