import { DOCUMENT, Injectable, computed, effect, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

import { MockStore } from '../data/mock-store';
import { DEFAULT_THEME, sameTheme, themeName, themePalette, themeVars } from '../data/themes';
import type { ThemeColours } from '../models';
import { ActivityService } from './activity.service';
import { DisplayService } from './display.service';

/** Paints the app in the super admin's colours and in the mode each person chose. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly display = inject(DisplayService);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly meta = inject(Meta);
  private readonly settings = this.store.select('settings');

  readonly theme = computed<ThemeColours>(() => this.settings().theme ?? DEFAULT_THEME);

  /** Called once by the root component. */
  start(): void {
    effect(() => {
      const theme = this.theme();
      const standard = sameTheme(theme, DEFAULT_THEME);
      for (const [name, value] of Object.entries(themeVars(theme))) {
        if (standard) this.root.style.removeProperty(name);
        else this.root.style.setProperty(name, value);
      }
      // The browser's own bar on phones continues the top bar.
      const side = standard ? DEFAULT_THEME.main : themePalette(theme).light['--byh-bg-side'];
      this.meta.updateTag({ name: 'theme-color', content: side });
    });
    effect(() => {
      const scheme = this.display.scheme();
      this.root.style.colorScheme = scheme;
      this.display.rememberScheme(scheme);
    });
  }

  save(theme: ThemeColours): void {
    if (sameTheme(theme, this.theme())) return;
    const { main, accent } = theme;
    this.store.update('settings', (s) => ({ ...s, theme: { main, accent } }));
    this.activity.log('settings', $localize`Changed the app colours to ${themeName(theme)}:theme:`);
  }
}
