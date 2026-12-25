import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';
import { layoutText } from '@byh/layout';

import { EDITOR_ENGLISH } from './english';

/** Shows the saved value again after a change that was refused or corrected. */
@Directive()
abstract class Field<T extends string | number> {
  private readonly injector = inject(Injector);
  readonly label = input.required<string>();
  readonly value = input.required<T>();
  /** The label is for screen readers only. */
  readonly bare = input(false);
  /** The ID of a text about this field, such as why its last value was refused. */
  readonly describedBy = input<string | null>(null);
  readonly changed = output<T>();

  protected settle(field: HTMLInputElement): void {
    afterNextRender(
      { write: () => (field.value = String(this.value())) },
      { injector: this.injector },
    );
  }
}

@Component({
  selector: 'byh-text-field',
  template: `
    <label class="lv-field">
      <span [class.lv-hidden]="bare()">{{ label() }}</span>
      <input
        [attr.maxlength]="max()"
        [attr.aria-describedby]="describedBy()"
        [value]="value()"
        (change)="change($any($event.target))"
      />
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextField extends Field<string> {
  readonly max = input(24);
  /** An empty text is refused. */
  readonly needed = input(false);

  protected change(field: HTMLInputElement): void {
    const text = field.value.trim();
    if (text || !this.needed()) this.changed.emit(text);
    this.settle(field);
  }
}

@Component({
  selector: 'byh-number-field',
  template: `
    <label class="lv-field">
      <span [class.lv-hidden]="bare()">{{ label() }}</span>
      <input
        type="number"
        [min]="min()"
        [max]="max()"
        [attr.aria-describedby]="describedBy()"
        [value]="value()"
        (change)="change($any($event.target))"
      />
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberField extends Field<number> {
  readonly min = input(1);
  readonly max = input.required<number>();

  protected change(field: HTMLInputElement): void {
    const typed = Math.floor(Number(field.value) || 0);
    this.changed.emit(Math.max(this.min(), Math.min(this.max(), typed)));
    this.settle(field);
  }
}

export interface Choice {
  id: string;
  label: string;
}

@Component({
  selector: 'byh-choice-field',
  template: `
    <label class="lv-field">
      <span>{{ label() }}</span>
      <select (change)="changed.emit($any($event.target).value)">
        @if (!known()) {
          <option value="" disabled selected>{{ placeholder() }}</option>
        }
        @for (c of choices(); track c.id) {
          <option [value]="c.id" [selected]="c.id === value()">{{ c.label }}</option>
        }
      </select>
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoiceField {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly choices = input.required<readonly Choice[]>();
  /** Shown while the value is not one of the choices. */
  readonly placeholder = input(layoutText('editor', EDITOR_ENGLISH).chooseOne);
  readonly changed = output<string>();

  protected known(): boolean {
    return this.choices().some((c) => c.id === this.value());
  }
}

/** Adds something with a name, such as a section. */
@Component({
  selector: 'byh-add-name',
  template: `
    <form class="lv-line" (submit)="$event.preventDefault(); add(name)">
      <label class="lv-field">
        <span class="lv-hidden">{{ label() }}</span>
        <input #name [attr.maxlength]="max()" [placeholder]="placeholder()" />
      </label>
      <button type="submit" class="lv-btn">{{ text.add }}</button>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddName {
  protected readonly text = layoutText('editor', EDITOR_ENGLISH);
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly max = input(24);
  readonly added = output<string>();

  protected add(field: HTMLInputElement): void {
    const name = field.value.trim();
    if (!name) return;
    this.added.emit(name);
    field.value = '';
  }
}
