import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  type TemplateRef,
  computed,
  contentChild,
  inject,
  output,
  signal,
} from '@angular/core';
import { type Landmark, type LayoutProblem, allUnits, resizeItem, turnItem } from '@byh/layout';
import { type ItemMove, LayoutViewer } from '@byh/layout/viewer';

import { NumberField, TextField } from './fields';
import { Icon } from './icon';
import { LAYOUT_EDITING } from './layout-editing';

/**
 * What every editor looks like: a bar, the drawing or a list, and panels beside it. The tools of a
 * design fill it with templates: `bar`, `add`, `list` for a phone, `item` for the unit that is selected,
 * `place` for when nothing is, and `panels`.
 */
@Component({
  selector: 'byh-editor-frame',
  imports: [Icon, LayoutViewer, NgTemplateOutlet, NumberField, TextField],
  templateUrl: './editor-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class EditorFrame {
  protected readonly editing = inject(LAYOUT_EDITING);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly unitMoved = output<ItemMove>();
  /** The Delete key was pressed on a unit. */
  readonly unitRemoved = output<void>();

  protected readonly bar = contentChild.required<TemplateRef<unknown>>('bar');
  protected readonly add = contentChild<TemplateRef<unknown>>('add');
  protected readonly list = contentChild.required<TemplateRef<unknown>>('list');
  protected readonly item = contentChild.required<TemplateRef<unknown>>('item');
  protected readonly place = contentChild.required<TemplateRef<unknown>>('place');
  protected readonly panels = contentChild.required<TemplateRef<unknown>>('panels');

  protected readonly standProblems = computed(
    () => new Set(this.editing.problems().map((p) => p.floorId)),
  );
  protected readonly total = computed(() => allUnits(this.editing.layout()).length);

  /** A photo to trace over. It stays in memory only. Guests never see it. */
  protected readonly photo = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearPhoto());
  }

  protected openProblem(p: LayoutProblem): void {
    this.editing.openFloor(p.floorId);
    this.editing.select(p.itemId);
  }

  protected move(m: ItemMove): void {
    if (this.editing.floor().landmarks.some((l) => l.id === m.id))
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
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const { history } = this.editing;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) history.redo();
      else history.undo();
    } else if (/^(Delete|Backspace)$/.test(event.key) && target.closest('byh-layout-viewer')) {
      const landmark = this.editing.landmark();
      if (!landmark && !this.editing.unit()) return;
      event.preventDefault();
      if (landmark) this.removeLandmark(landmark.id);
      else this.unitRemoved.emit();
    }
  }
}
