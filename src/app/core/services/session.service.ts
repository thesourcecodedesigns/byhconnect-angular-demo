import { Injectable, computed, inject, signal } from '@angular/core';

import { ACCOUNTS } from '../data/seed.data';
import { MockStore } from '../data/mock-store';
import type { Role } from '../models';

const ACCOUNT_KEY = 'byhc.account';
const PROPERTY_KEY = 'byhc.property';

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
};

/** Who is signed in, which property they are looking at, and what they may do there. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly store = inject(MockStore);
  private readonly members = this.store.select('members');
  private readonly properties = this.store.select('properties');
  private readonly email = signal(read(ACCOUNT_KEY));
  private readonly propertyId = signal(read(PROPERTY_KEY));

  readonly account = computed(() => ACCOUNTS.find((a) => a.email === this.email()) ?? null);
  readonly isStaff = computed(() => this.account()?.kind === 'staff');

  /** Every partner screen is limited to the properties this person belongs to. */
  readonly myProperties = computed(() => {
    const email = this.account()?.email;
    const ids = new Set(
      this.members()
        .filter((m) => m.email === email && m.status === 'active')
        .map((m) => m.propertyId),
    );
    return this.properties().filter((p) => ids.has(p.id));
  });

  readonly property = computed(() => {
    const mine = this.myProperties();
    return mine.find((p) => p.id === this.propertyId()) ?? mine[0] ?? null;
  });

  readonly role = computed<Role | null>(() => {
    const p = this.property();
    return p ? this.roleAt(p.id) : null;
  });
  readonly canManage = computed(() => this.role() === 'owner' || this.role() === 'manager');
  readonly isOwner = computed(() => this.role() === 'owner');

  roleAt(propertyId: string): Role | null {
    const email = this.account()?.email;
    return (
      this.members().find(
        (m) => m.propertyId === propertyId && m.email === email && m.status === 'active',
      )?.role ?? null
    );
  }

  signIn(email: string): void {
    this.email.set(email);
    write(ACCOUNT_KEY, email);
  }

  signOut(): void {
    this.email.set(null);
    this.propertyId.set(null);
    write(ACCOUNT_KEY, null);
    write(PROPERTY_KEY, null);
  }

  openProperty(id: string): void {
    this.propertyId.set(id);
    write(PROPERTY_KEY, id);
  }
}
