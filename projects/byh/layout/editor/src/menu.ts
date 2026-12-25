import { Menu as AriaMenu, MenuContent, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Choice } from './fields';

/** A button that opens a short list of things to add. */
@Component({
  selector: 'byh-menu',
  imports: [AriaMenu, MenuContent, MenuItem, MenuTrigger],
  template: `
    <button type="button" class="lv-btn" ngMenuTrigger [menu]="menu">
      <ng-content />
    </button>
    <div
      ngMenu
      class="lv-menu"
      #menu="ngMenu"
      [hidden]="!menu.visible()"
      (itemSelected)="chosen.emit($any($event))"
    >
      <ng-template ngMenuContent>
        @for (c of choices(); track c.id) {
          <button type="button" ngMenuItem [value]="c.id" [searchTerm]="c.label">
            {{ c.label }}
          </button>
        }
      </ng-template>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu {
  readonly choices = input.required<readonly Choice[]>();
  readonly chosen = output<string>();
}
