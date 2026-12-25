import { Injectable, computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';

import { type DbState, buildPartnerSites, buildSeed, rollForward } from './seed.data';

const KEY = 'byhc.demo.v3';
const OLD_KEY = 'byhc.demo.v2';

const load = (): DbState => {
  try {
    // Saved by an earlier version of the demo. It would use up the browser's storage.
    localStorage.removeItem(OLD_KEY);
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const state = JSON.parse(saved) as DbState;
      // Data saved before partner sites existed gets the default list.
      return rollForward({ ...state, partnerSites: state.partnerSites ?? buildPartnerSites() });
    }
  } catch {
    // Unreadable or blocked storage: start from the sample data.
  }
  return buildSeed();
};

/**
 * Stands in for the .NET API. Only the feature services use it, so replacing it
 * with the generated API client does not touch the screens.
 */
@Injectable({ providedIn: 'root' })
export class MockStore {
  private readonly state = signal<DbState>(load());

  /** False when the browser refused to save, for example because storage is full. */
  readonly saved = signal(true);

  select<K extends keyof DbState>(key: K): Signal<DbState[K]> {
    return computed(() => this.state()[key]);
  }

  update<K extends keyof DbState>(key: K, change: (value: DbState[K]) => DbState[K]): void {
    this.state.update((s) => ({ ...s, [key]: change(s[key]) }));
    this.persist();
  }

  reset(): void {
    this.state.set(buildSeed());
    this.persist();
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state()));
      this.saved.set(true);
    } catch {
      this.saved.set(false);
    }
  }
}
