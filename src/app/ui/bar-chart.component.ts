import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface ChartPoint {
  /** Under the bar, so keep it short. */
  label: string;
  /** The full name, for the table and on hover. */
  name?: string;
  value: number;
}

/** One measure over time. Values show on hover and focus, and in the table below the chart. */
@Component({
  selector: 'app-bar-chart',
  template: `
    <figure>
      <figcaption>
        <h2>{{ name() }}</h2>
        <p class="small muted" aria-hidden="true">
          @if (active(); as p) {
            {{ p.name ?? p.label }}: <strong class="num">{{ format()(p.value) }}</strong>
          } @else {
            {{ hint() }}
          }
        </p>
      </figcaption>
      <div class="plot" aria-hidden="true" (pointerleave)="activeIndex.set(null)">
        <div class="scale">
          @for (t of ticks(); track t) {
            <span class="num" [style.bottom.%]="(t / top()) * 100">{{ format()(t) }}</span>
          }
        </div>
        <div class="bars">
          @for (t of ticks(); track t) {
            <i [style.bottom.%]="(t / top()) * 100"></i>
          }
          @for (p of points(); track $index; let i = $index) {
            <div
              class="column"
              [class.dim]="activeIndex() !== null && activeIndex() !== i"
              (pointerenter)="activeIndex.set(i)"
              (pointerdown)="activeIndex.set(i)"
            >
              <div class="bar" [style.height.%]="(p.value / top()) * 100"></div>
              <span>{{ p.label }}</span>
            </div>
          }
        </div>
      </div>
      <details>
        <summary i18n>Show as a table</summary>
        <table class="table">
          <thead>
            <tr>
              <th scope="col">{{ unit() }}</th>
              <th scope="col" class="end">{{ name() }}</th>
            </tr>
          </thead>
          <tbody>
            @for (p of points(); track $index) {
              <tr>
                <td>{{ p.name ?? p.label }}</td>
                <td class="end num">{{ format()(p.value) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </details>
    </figure>
  `,
  styles: `
    figure {
      display: grid;
      gap: 1rem;
    }
    .plot {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.625rem;
      height: 13rem;
      padding: 0.5rem 0 1.5rem;
    }
    .scale {
      position: relative;
      min-width: 3.25rem;
    }
    .scale span {
      position: absolute;
      right: 0;
      transform: translateY(50%);
      font-size: var(--byh-text-xs);
      color: var(--byh-text-secondary);
    }
    .bars {
      position: relative;
      display: flex;
    }
    i {
      position: absolute;
      inset-inline: 0;
      border-top: 1px solid var(--byh-border-subtle);
    }
    .column {
      position: relative;
      flex: 1;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }
    .column > span {
      position: absolute;
      top: calc(100% + 0.375rem);
      font-size: var(--byh-text-xs);
      color: var(--byh-text-secondary);
    }
    .bar {
      width: min(1.75rem, 60%);
      border-radius: 4px 4px 0 0;
      background: var(--byh-text-success);
      transition: opacity 150ms;
    }
    .dim .bar {
      opacity: 0.45;
    }
    summary {
      width: fit-content;
      font-size: var(--byh-text-sm);
      color: var(--byh-text-secondary);
      cursor: pointer;
    }
    td,
    th {
      padding: 0.375rem 0 !important;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChartComponent {
  readonly name = input.required<string>();
  readonly hint = input('');
  /** What one bar stands for. */
  readonly unit = input($localize`Month`);
  readonly points = input.required<ChartPoint[]>();
  readonly format = input.required<(value: number) => string>();
  /** Fixes the top of the scale, for example 100 for a percentage. */
  readonly max = input<number | null>(null);

  protected readonly activeIndex = signal<number | null>(null);
  protected readonly active = computed(() => {
    const i = this.activeIndex();
    return i === null ? null : this.points()[i];
  });

  private readonly stepSize = computed(() => {
    const highest = this.max() ?? Math.max(1, ...this.points().map((p) => p.value));
    const rough = highest / 4;
    const power = 10 ** Math.floor(Math.log10(rough));
    return [1, 2, 2.5, 5, 10].map((n) => n * power).find((s) => s >= rough)!;
  });
  protected readonly top = computed(() => {
    const highest = this.max() ?? Math.max(1, ...this.points().map((p) => p.value));
    return this.max() ?? Math.ceil(highest / this.stepSize()) * this.stepSize();
  });
  protected readonly ticks = computed(() =>
    Array.from(
      { length: Math.floor(this.top() / this.stepSize()) + 1 },
      (_, i) => i * this.stepSize(),
    ),
  );
}
