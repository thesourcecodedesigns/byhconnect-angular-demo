import {
  Injectable,
  PendingTasks,
  type Signal,
  type Type,
  type WritableSignal,
  inject,
  signal,
  untracked,
} from '@angular/core';
import type { LayoutDesign } from '@byh/layout';

export type DesignState = Type<unknown> | 'loading' | 'failed';

/** Downloads each design once, so the next layout that uses it is drawn at once. */
@Injectable({ providedIn: 'root' })
export class DesignLoader {
  private readonly tasks = inject(PendingTasks);
  private readonly states = new Map<LayoutDesign['view'], WritableSignal<DesignState>>();

  state(load: LayoutDesign['view']): Signal<DesignState> {
    const known = this.states.get(load);
    if (known) return known;
    const state = signal<DesignState>('loading');
    this.states.set(load, state);
    void this.tasks.run(() =>
      load().then(
        (component) => state.set(component),
        () => state.set('failed'),
      ),
    );
    return state;
  }

  /** Lets a new viewer try a failed download again. A viewer that is open keeps its message. */
  forgetFailures(): void {
    for (const [load, state] of this.states)
      if (untracked(state) === 'failed') this.states.delete(load);
  }
}
