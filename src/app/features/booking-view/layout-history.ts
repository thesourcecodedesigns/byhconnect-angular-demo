import { computed, signal } from '@angular/core';

import type { Layout, LayoutFloor } from '../../core/models';

const LIMIT = 50;

/** Undo and redo for a draft layout. Every change is saved at once. */
export class LayoutHistory {
  private readonly undoStack = signal<Layout[]>([]);
  private readonly redoStack = signal<Layout[]>([]);
  readonly canUndo = computed(() => this.undoStack().length > 0);
  readonly canRedo = computed(() => this.redoStack().length > 0);

  constructor(
    private readonly draft: () => Layout,
    private readonly save: (next: Layout) => void,
  ) {}

  commit(change: (draft: Layout) => void): void {
    const before = this.draft();
    const next = structuredClone(before);
    change(next);
    this.undoStack.update((s) => [...s.slice(1 - LIMIT), before]);
    this.redoStack.set([]);
    this.save(next);
  }

  editFloor(id: string, change: (floor: LayoutFloor, layout: Layout) => void): void {
    this.commit((layout) =>
      change(
        layout.floors.find((f) => f.id === id)!,
        layout,
      ),
    );
  }

  undo(): void {
    this.step(this.undoStack, this.redoStack);
  }

  redo(): void {
    this.step(this.redoStack, this.undoStack);
  }

  /** Forgets every step, for example after an earlier version is restored. */
  clear(): void {
    this.undoStack.set([]);
    this.redoStack.set([]);
  }

  private step(from: typeof this.undoStack, to: typeof this.undoStack): void {
    const target = from().at(-1);
    if (!target) return;
    to.update((s) => [...s, this.draft()]);
    from.update((s) => s.slice(0, -1));
    this.save(target);
  }
}
