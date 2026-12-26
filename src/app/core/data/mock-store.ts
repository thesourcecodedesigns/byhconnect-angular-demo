import { Injectable, computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';

import { fromCompactJson, toCompactJson } from './compact-json';
import { packSeats, readDrawings, unpackSeats } from './seat-storage';
import { type DbState, buildSeed, rollForward } from './seed.data';

const KEY = 'byhc.demo.v12';
const OLD_KEYS = [
  'byhc.demo.v2',
  'byhc.demo.v3',
  'byhc.demo.v4',
  'byhc.demo.v5',
  'byhc.demo.v6',
  'byhc.demo.v7',
  'byhc.demo.v8',
  'byhc.demo.v9',
  'byhc.demo.v10',
  'byhc.demo.v11',
];

const load = (): DbState => {
  try {
    // Saved by earlier versions of the demo. They would use up the browser's storage.
    for (const key of OLD_KEYS) localStorage.removeItem(key);
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const state = fromCompactJson(saved) as ReturnType<typeof packSeats>;
      return rollForward(readDrawings(unpackSeats(state)));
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
      localStorage.setItem(KEY, toCompactJson(packSeats(this.state())));
      this.saved.set(true);
    } catch {
      this.saved.set(false);
    }
  }
}
