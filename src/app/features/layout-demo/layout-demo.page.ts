import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  ALL_IN_SERVICE,
  type Layout,
  LayoutCategories,
  type OutOfService,
  type UnitStatus,
  allUnits,
  outOfServiceIds,
} from '@byh/layout';
import { ItemForm, LayoutEditor, NumberField } from '@byh/layout/editor';
import { OutOfServiceEditor } from '@byh/layout/out-of-service';
import { LayoutViewer } from '@byh/layout/viewer';

import { saveLanguage, savedLanguage } from '../../core/data/layout-language';
import { LANGUAGES } from '../../core/data/translations';
import type { Language } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';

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
  imports: [
    ItemForm,
    LayoutEditor,
    LayoutViewer,
    MatSlideToggleModule,
    NumberField,
    OutOfServiceEditor,
  ],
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
        <div class="row">
          <label>
            Language of the tools
            <select (change)="setLanguage($any($event.target).value)">
              <option value="">English</option>
              @for (l of languages; track l.id) {
                <option [value]="l.id" [lang]="l.id" [selected]="l.id === language">
                  {{ l.own }}
                </option>
              }
            </select>
          </label>
          <button type="button" class="btn btn--outline" (click)="layout.set(null)">
            Start again
          </button>
        </div>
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
      <div class="both" [attr.lang]="language || null">
        <section class="stack" aria-label="Partner editor">
          <h2>Partner editor</h2>
          <div class="row" role="group" aria-label="Partner view">
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="!servicing()"
              (click)="servicing.set(false)"
            >
              Draw
            </button>
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="servicing()"
              (click)="servicing.set(true)"
            >
              Out of service
            </button>
            @if (category().id === 'restaurant' && !servicing()) {
              <mat-slide-toggle [checked]="ownForm()" (change)="ownForm.set($event.checked)"
                >Use this page's own table form</mat-slide-toggle
              >
            }
          </div>
          @if (servicing() && layout(); as l) {
            <byh-out-of-service [category]="category().id" [layout]="l" [(outOfService)]="out" />
          } @else {
            <byh-layout-editor
              [category]="category().id"
              [(outOfService)]="out"
              [(layout)]="layout"
            >
              @if (ownForm()) {
                <ng-template byhItemForm="table" let-table let-edit="edit">
                  <byh-number-field
                    label="Guests"
                    [max]="12"
                    [value]="table.seats"
                    (changed)="edit({ seats: $event })"
                  />
                  <byh-number-field
                    label="Minimum spend in rupees"
                    [min]="0"
                    [max]="100000"
                    [value]="spend()[table.unitId] ?? 0"
                    (changed)="setSpend(table.unitId, $event)"
                  />
                </ng-template>
              }
            </byh-layout-editor>
          }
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
                [outOfService]="out()"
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
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(ToastService);
  protected readonly categories = inject(LayoutCategories).all;
  protected readonly names = NAMES;
  protected readonly languages = LANGUAGES;
  protected readonly language = savedLanguage();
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
  protected readonly servicing = signal(false);
  protected readonly out = linkedSignal<unknown, OutOfService>({
    source: this.category,
    computation: () => ALL_IN_SERVICE,
  });
  /** Shows how an app puts its own fields in the popover, also for a value the drawing does not have. */
  protected readonly ownForm = signal(false);
  protected readonly spend = signal<Record<string, number>>({});
  protected readonly sales = signal(true);
  private readonly chosen = linkedSignal<unknown, ReadonlySet<string>>({
    source: this.category,
    computation: () => new Set(),
  });

  /** What breaks after a guest chose it drops out by itself. */
  private readonly picked = computed(() => {
    const layout = this.layout();
    const out = layout ? outOfServiceIds(layout, this.out()) : new Set();
    return new Set([...this.chosen()].filter((id) => !out.has(id)));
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

  protected setLanguage(language: Language | ''): void {
    if (saveLanguage(language)) this.document.location.reload();
    else this.toast.show('This browser does not save the language.');
  }

  protected setSpend(unitId: string, rupees: number): void {
    this.spend.update((old) => ({ ...old, [unitId]: rupees }));
  }

  protected toggle(id: string | null): void {
    if (!id) return;
    this.chosen.update((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
}
