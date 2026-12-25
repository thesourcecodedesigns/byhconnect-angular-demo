import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { layoutText, newLandmark } from '@byh/layout';

import { EDITOR_ENGLISH } from './english';
import { Icon } from './icon';
import { LAYOUT_EDITING } from './layout-editing';
import { Menu } from './menu';

/** Switches between floors or levels, and adds one. */
@Component({
  selector: 'byh-floor-tabs',
  imports: [Icon],
  template: `
    <div class="lv-row" role="group" [attr.aria-label]="label()">
      @for (f of editing.layout().floors; track f.id) {
        <button
          type="button"
          class="lv-chip"
          [attr.aria-pressed]="f.id === editing.floor().id"
          (click)="editing.openFloor(f.id)"
        >
          {{ f.label }}
        </button>
      }
      @if (editing.category().features.floors) {
        <button type="button" class="lv-btn lv-btn--text" (click)="added.emit()">
          <byh-icon name="plus" />{{ one() }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloorTabs {
  protected readonly editing = inject(LAYOUT_EDITING);
  /** Such as "Floors". */
  readonly label = input.required<string>();
  /** Such as "Floor". */
  readonly one = input.required<string>();
  readonly added = output<void>();
}

/** Makes the open floor longer or shorter. */
@Component({
  selector: 'byh-floor-length',
  imports: [Icon],
  template: `
    <div class="lv-row">
      <span class="lv-small">{{ label() }}</span>
      <button
        type="button"
        class="lv-btn lv-btn--icon"
        [attr.aria-label]="text.shorter"
        (click)="resize(-2)"
      >
        <byh-icon name="minus" />
      </button>
      <button
        type="button"
        class="lv-btn lv-btn--icon"
        [attr.aria-label]="text.longer"
        (click)="resize(2)"
      >
        <byh-icon name="plus" />
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloorLength {
  private readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('editor', EDITOR_ENGLISH);
  readonly label = input(this.text.length);
  readonly min = input(8);

  protected resize(by: number): void {
    this.editing.edit((f) => void (f.height = Math.max(this.min(), Math.min(80, f.height + by))));
  }
}

/** Adds one of the landmarks of the category. */
@Component({
  selector: 'byh-landmark-menu',
  imports: [Icon, Menu],
  template: `
    <byh-menu [choices]="choices()" (chosen)="add($event)">
      <byh-icon name="flag" />{{ text.landmark }}
    </byh-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandmarkMenu {
  private readonly editing = inject(LAYOUT_EDITING);
  protected readonly text = layoutText('editor', EDITOR_ENGLISH);
  protected readonly choices = computed(() =>
    this.editing.category().landmarks.map((l) => ({ id: l.kind, label: l.label })),
  );

  protected add(kind: string): void {
    const choice = this.editing.category().landmarks.find((l) => l.kind === kind)!;
    let id = '';
    this.editing.edit((floor) => {
      const landmark = newLandmark(floor, choice);
      id = landmark.id;
      floor.landmarks.push(landmark);
    });
    this.editing.open(id);
  }
}
