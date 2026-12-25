import { newId } from '../ids';
import type { ActivityEntry, User } from '../models';
import type { MockStore } from './mock-store';

/** The oldest entries go first, so the log never fills the browser's storage. */
const KEEP = 500;

type Actor = Pick<ActivityEntry, 'email' | 'name' | 'kind'>;

export const actorOf = (user: User | null): Actor =>
  user
    ? { email: user.email, name: user.name, kind: user.kind }
    : { email: '', name: 'Unknown', kind: 'visitor' };

/** Newest first. */
export const addActivity = (store: MockStore, entry: Omit<ActivityEntry, 'id' | 'at'>): void =>
  store.update('activity', (list) =>
    [{ ...entry, id: newId('a'), at: new Date().toISOString() }, ...list].slice(0, KEEP),
  );

/** The browser and system in plain words, for example "Chrome on Windows". */
export const deviceName = (agent: string): string => {
  const find = (list: [RegExp, string][]) => list.find(([re]) => re.test(agent))?.[1];
  const browser = find([
    [/Edg/, 'Edge'],
    [/OPR/, 'Opera'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ]);
  const system = find([
    [/Android/, 'Android'],
    [/iPhone|iPad/, 'iOS'],
    [/Windows/, 'Windows'],
    [/Mac OS/, 'macOS'],
    [/Linux/, 'Linux'],
  ]);
  return $localize`${browser ?? $localize`Unknown browser`}:browser: on ${system ?? $localize`an unknown system`}:system:`;
};
