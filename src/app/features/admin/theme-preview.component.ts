import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { DEFAULT_THEME, sameTheme, themeVars } from '../../core/data/themes';
import type { ThemeColours } from '../../core/models';

/** A small picture of the app in a theme that may not be the one in use. */
@Component({
  selector: 'app-theme-preview',
  template: `
    <div class="side">
      <strong i18n>BYHConnect</strong>
      <span class="on" i18n>Today</span>
      <span i18n>Bookings <b>3</b></span>
      <span i18n>Rates</span>
    </div>
    <div class="body">
      <strong i18n>Today</strong>
      <div class="card">
        <span i18n>Room 204, two nights</span>
        <span class="tag tag--good" i18n>Confirmed</span>
        <span class="link" i18n>Open booking</span>
      </div>
      <div class="row">
        <span class="btn btn--accent btn--sm" i18n>Accept</span>
        <span class="btn btn--sm" i18n>Check in</span>
        <span class="btn btn--outline btn--sm" i18n>Message</span>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 8.5rem minmax(0, 1fr);
      overflow: hidden;
      border: 1px solid var(--byh-border-cream);
      border-radius: var(--byh-radius-lg);
      background: var(--byh-bg-app);
      color: var(--byh-text-primary);
      font-size: var(--byh-text-sm);
    }
    .side {
      display: grid;
      align-content: start;
      gap: 0.25rem;
      padding: 0.875rem 0.5rem;
      background: var(--byh-bg-side);
      color: var(--byh-text-side);
    }
    .side strong {
      padding: 0 0.5rem 0.5rem;
      color: var(--byh-text-side-strong);
    }
    .side span {
      display: flex;
      justify-content: space-between;
      padding: 0.25rem 0.5rem;
      border-radius: var(--byh-radius-sm);
    }
    .side .on {
      background: var(--byh-text-side);
      color: var(--byh-bg-side);
      font-weight: 700;
    }
    .side b {
      min-width: 1.25rem;
      border-radius: var(--byh-radius-pill);
      background: var(--byh-bg-brand);
      color: var(--byh-text-inverse);
      font-size: var(--byh-text-xs);
      line-height: 1.25rem;
      text-align: center;
    }
    .body {
      display: grid;
      align-content: start;
      gap: 0.75rem;
      padding: 0.875rem;
    }
    .card {
      display: grid;
      justify-items: start;
      gap: 0.375rem;
      padding: 0.75rem;
      border: 1px solid var(--byh-border-cream);
      border-radius: var(--byh-radius-md);
      background: var(--byh-bg-surface);
    }
    .btn,
    .link {
      cursor: default;
    }
  `,
  host: {
    'aria-hidden': 'true',
    '[class.byh-default-theme]': 'standard()',
    '[style]': 'vars()',
    '[style.color-scheme]': 'mode()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePreviewComponent {
  readonly theme = input.required<ThemeColours>();
  readonly mode = input.required<'light' | 'dark'>();

  protected readonly standard = computed(() => sameTheme(this.theme(), DEFAULT_THEME));
  protected readonly vars = computed(() => (this.standard() ? {} : themeVars(this.theme())));
}
