import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { type Layout, LayoutCategories, type UnitStatus, allUnits } from '@byh/layout';
import { LayoutEditor } from '@byh/layout/editor';
import { LayoutViewer } from '@byh/layout/viewer';

const NAMES: Record<string, string> = {
  restaurant: 'Restaurant',
  'hall-spaces': 'Hall spaces',
  'hall-events': 'Hall events',
  cinema: 'Cinema',
  seminar: 'Seminar',
  stadium: 'Stadium',
};
/** Every seventh table or seat is taken in the guest view. */
const TAKEN = 7;

/** One draft in the editor and the viewer of the layout library. Nothing here is saved. */
@Component({
  selector: 'app-layout-demo-page',
  imports: [LayoutEditor, LayoutViewer, MatSlideToggleModule],
  template: `
    <main class="page">
      <div class="page-head">
        <div>
          <h1>Layout library</h1>
          <p>
            Choose a category. The library loads its design and tools, and the guest view follows
            every change you draw.
          </p>
        </div>
        <button type="button" class="btn btn--outline" (click)="layout.set(null)">
          Start again
        </button>
      </div>
      <div class="row" role="group" aria-label="Category">
        @for (c of categories; track c.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="c.id === category().id"
            (click)="category.set(c)"
          >
            {{ names[c.id] ?? c.id }}
          </button>
        }
      </div>
      <div class="both">
        <section class="stack" aria-label="Partner editor">
          <h2>Partner editor</h2>
          <byh-layout-editor [category]="category().id" [(layout)]="layout" />
        </section>
        <section class="stack guest" aria-label="Guest view">
          <h2>Guest view</h2>
          @if (layout(); as l) {
            <div class="panel">
              <div class="row row--between">
                <mat-slide-toggle [checked]="sales()" (change)="sales.set($event.checked)"
                  >Some are taken</mat-slide-toggle
                >
                @if (l.floors.length > 1) {
                  <label class="small">
                    Show
                    <select (change)="floorId.set($any($event.target).value)">
                      @if (isStadium()) {
                        <option value="" [selected]="!floorId()">All stands</option>
                      }
                      @for (f of l.floors; track f.id) {
                        <option [value]="f.id" [selected]="f.id === floorId()">
                          {{ f.label }}
                        </option>
                      }
                    </select>
                  </label>
                }
              </div>
              <byh-layout-viewer
                [category]="category().id"
                [layout]="l"
                [statuses]="statuses()"
                [(floorId)]="floorId"
                (pick)="toggle($event)"
              />
              <p class="small" aria-live="polite">{{ summary() }}</p>
            </div>
          } @else {
            <p class="panel muted">Start a drawing to see what guests get.</p>
          }
        </section>
      </div>
    </main>
  `,
  styles: `
    .page {
      max-width: 96rem;
    }
    .both {
      display: grid;
      gap: 2rem;
      align-items: start;
      grid-template-columns: minmax(0, 1fr);
    }
    select {
      min-height: 2.25rem;
      padding: 0 0.5rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-sm);
      background: var(--byh-bg-surface);
      color: inherit;
      font: inherit;
    }
    @media (min-width: 72rem) {
      .both {
        grid-template-columns: minmax(0, 1fr) 26rem;
      }
      .guest {
        position: sticky;
        top: 1.5rem;
      }
    }
    @media (max-width: 47.99rem) {
      .page {
        padding: 1.25rem 1rem 3rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutDemoPage {
  protected readonly categories = inject(LayoutCategories).all;
  protected readonly names = NAMES;
  protected readonly category = signal(this.categories[0]);
  /** Opens the first template of the category that has something on it. */
  protected readonly layout = linkedSignal<Layout | null>(
    () =>
      this.category()
        .templates.map((t) => t.build('demo'))
        .find((l) => allUnits(l).length) ?? null,
  );
  protected readonly floorId = linkedSignal({ source: this.category, computation: () => '' });
  protected readonly isStadium = computed(() => !!this.layout()?.floors[0]?.stand);
  protected readonly sales = signal(true);
  private readonly picked = linkedSignal<unknown, ReadonlySet<string>>({
    source: this.category,
    computation: () => new Set(),
  });

  private readonly units = computed(() => {
    const layout = this.layout();
    return layout ? allUnits(layout) : [];
  });
  protected readonly statuses = computed(() => {
    const out: Record<string, UnitStatus> = {};
    this.units().forEach((u, i) => {
      if (this.picked().has(u.unitId)) out[u.unitId] = 'selected';
      else if (this.sales() && i % TAKEN === TAKEN - 1) out[u.unitId] = 'booked';
    });
    return out;
  });
  protected readonly summary = computed(() => {
    const { one, many } = this.category().words;
    const names = this.units()
      .filter((u) => this.picked().has(u.unitId))
      .map((u) => u.label);
    return names.length
      ? `${names.length} ${names.length === 1 ? one : many} chosen: ${names.join(', ')}`
      : `Choose a ${one}.`;
  });

  protected toggle(id: string | null): void {
    if (!id) return;
    this.picked.update((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
}
