import { Injectable, computed, inject, signal } from '@angular/core';

import { SessionService } from './session.service';

export type ColourMode = 'light' | 'dark' | 'device';

interface DisplayChoice {
  mode: ColourMode;
  /** The sidebar shows icons only. */
  slim: boolean;
}

const KEY = 'byhc.display';
/** Read by index.html before the app starts, so a dark screen does not flash white. */
const SCHEME_KEY = 'byhc.scheme';
const START: DisplayChoice = { mode: 'light', slim: false };

type Saved = Record<string, DisplayChoice>;

const load = (): Saved => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Saved;
  } catch {
    return {};
  }
};

const save = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
};

/** How each person likes the app to look, kept in this browser. */
@Injectable({ providedIn: 'root' })
export class DisplayService {
  private readonly session = inject(SessionService);
  private readonly saved = signal(load());
  private readonly choice = computed<DisplayChoice>(() => ({
    ...START,
    ...this.saved()[this.session.account()?.email ?? ''],
  }));

  readonly mode = computed(() => this.choice().mode);
  readonly slim = computed(() => this.choice().slim);
  /** The CSS `color-scheme` for the page. */
  readonly scheme = computed(() => (this.mode() === 'device' ? 'light dark' : this.mode()));

  setMode(mode: ColourMode): void {
    this.change({ mode });
  }

  toggleSlim(): void {
    this.change({ slim: !this.slim() });
  }

  rememberScheme(scheme: string): void {
    save(SCHEME_KEY, scheme);
  }

  private change(patch: Partial<DisplayChoice>): void {
    const email = this.session.account()?.email ?? '';
    this.saved.update((s) => ({ ...s, [email]: { ...this.choice(), ...patch } }));
    save(KEY, JSON.stringify(this.saved()));
  }
}
