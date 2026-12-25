import { Injectable, computed, inject, signal } from '@angular/core';

import { mayUse } from '../data/access';
import { actorOf, addActivity, deviceName } from '../data/activity';
import { DEMO_ADMIN } from '../data/admin-seed';
import { MockStore } from '../data/mock-store';
import { isFeatureOn } from '../data/plans';
import { isSeated } from '../data/reference.data';
import type { AccessLevel, AreaId, FeatureId, Role, User, Vendor } from '../models';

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
  private readonly users = this.store.select('users');
  private readonly vendors = this.store.select('vendors');
  private readonly plans = this.store.select('plans');
  private readonly email = signal(read(ACCOUNT_KEY));
  private readonly propertyId = signal(read(PROPERTY_KEY));

  /** Null as soon as the super admin turns the account off. */
  readonly account = computed(() => {
    const user = this.users().find((u) => u.email === this.email());
    return user?.status === 'active' && !this.isClosed(user) ? user : null;
  });
  readonly isAdmin = computed(() => this.account()?.kind === 'admin');
  /** Works for Book Your Hour: a super admin or a member of staff. */
  readonly isPlatform = computed(() => ['admin', 'staff'].includes(this.account()?.kind ?? ''));
  /** The first screen for the person signed in. */
  readonly home = computed(() =>
    !this.account() ? '/sign-in' : this.isPlatform() ? '/admin' : '/today',
  );

  /** Every partner screen is limited to the properties this person belongs to. */
  readonly myProperties = computed(() => {
    const email = this.account()?.email;
    const ids = new Set(
      this.members()
        .filter((m) => m.email === email && m.status === 'active')
        .map((m) => m.propertyId),
    );
    const removed = this.removedVendors();
    return this.properties().filter((p) => ids.has(p.id) && !removed.has(p.vendorId));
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

  /** The business behind the open property. */
  readonly vendor = computed(
    () => this.vendors().find((v) => v.id === this.property()?.vendorId) ?? null,
  );

  /** The business a new property would belong to. Only owners can add one. */
  readonly vendorForNew = computed<Vendor | null>(() => {
    const email = this.account()?.email;
    const own = this.vendors().find((v) => v.ownerEmail === email && v.status === 'active');
    return own ?? (this.isOwner() && this.vendor()?.status === 'active' ? this.vendor() : null);
  });

  /** Every business the person signed in owns or works for. */
  readonly myVendorIds = computed(() => {
    const email = this.account()?.email;
    return new Set([
      ...this.myProperties().map((p) => p.vendorId),
      ...this.vendors()
        .filter((v) => v.ownerEmail === email && ['active', 'suspended'].includes(v.status))
        .map((v) => v.id),
    ]);
  });

  private readonly removedVendors = computed(
    () =>
      new Set(
        this.vendors()
          .filter((v) => v.status === 'removed')
          .map((v) => v.id),
      ),
  );

  /** True when the vendor's plan includes the feature, or the super admin switched it on by hand. */
  hasFeature(id: FeatureId): boolean {
    // Cinemas, seminar halls and stadiums sell nothing but tickets, so a plan cannot leave them out.
    if (id === 'events' && isSeated(this.property()?.kind)) return true;
    const vendor = this.vendor();
    return !vendor || isFeatureOn(vendor, this.plans(), id);
  }

  /** What the person signed in may do in the admin area. */
  can(area: AreaId, level: AccessLevel = 'change'): boolean {
    return mayUse(this.account(), area, level);
  }

  roleAt(propertyId: string): Role | null {
    const email = this.account()?.email;
    return (
      this.members().find(
        (m) => m.propertyId === propertyId && m.email === email && m.status === 'active',
      )?.role ?? null
    );
  }

  /** Partners and staff. Returns why the person cannot sign in, or null once they are in. */
  signIn(email: string): string | null {
    const wanted = email.trim().toLowerCase();
    const user = this.users().find((u) => u.email === wanted);
    if (user?.kind === 'admin') return $localize`Super admins sign in on their own page.`;
    if (!user) {
      const vendor = this.vendors()
        .filter((v) => v.ownerEmail === wanted)
        .at(-1);
      if (vendor?.status === 'pending')
        return $localize`Your registration is waiting for approval. You can sign in once it is approved.`;
      if (vendor?.status === 'declined')
        return $localize`Your registration was not approved. ${vendor.reason}:reason:`;
      return this.refuse(wanted, null, $localize`No account uses this email.`);
    }
    return this.enter(user);
  }

  signInAdmin(email: string, password: string): string | null {
    const wanted = email.trim().toLowerCase();
    const user = this.users().find((u) => u.email === wanted) ?? null;
    if (user?.kind !== 'admin' || password !== DEMO_ADMIN.password) {
      this.refuse(wanted, user, '');
      return $localize`The email or password is not right.`;
    }
    return this.enter(user);
  }

  signOut(): void {
    const user = this.account();
    if (user) this.logSignIn(user, $localize`Signed out`);
    this.email.set(null);
    this.propertyId.set(null);
    write(ACCOUNT_KEY, null);
    write(PROPERTY_KEY, null);
  }

  openProperty(id: string): void {
    this.propertyId.set(id);
    write(PROPERTY_KEY, id);
  }

  private enter(user: User): string | null {
    if (user.status === 'off' || this.isClosed(user))
      return this.refuse(
        user.email,
        user,
        $localize`This account is turned off. Contact Book Your Hour for help.`,
      );
    this.store.update('users', (list) =>
      list.map((u) =>
        u.email === user.email
          ? { ...u, status: 'active', lastSignInAt: new Date().toISOString() }
          : u,
      ),
    );
    if (user.status === 'invited')
      this.store.update('members', (list) =>
        list.map((m) => (m.email === user.email ? { ...m, status: 'active' } : m)),
      );
    this.email.set(user.email);
    write(ACCOUNT_KEY, user.email);
    this.logSignIn(user, $localize`Signed in`);
    return null;
  }

  /** True when every business this partner works for has been removed. */
  private isClosed(user: User): boolean {
    if (user.kind !== 'partner') return false;
    const ids = new Set(
      this.members()
        .filter((m) => m.email === user.email)
        .map((m) => m.propertyId),
    );
    const works = new Set([
      ...this.properties()
        .filter((p) => ids.has(p.id))
        .map((p) => p.vendorId),
      ...this.vendors()
        .filter((v) => v.ownerEmail === user.email && v.status !== 'declined')
        .map((v) => v.id),
    ]);
    return works.size > 0 && [...works].every((id) => this.removedVendors().has(id));
  }

  private refuse(email: string, user: User | null, message: string): string {
    this.logSignIn(
      user,
      user ? $localize`Could not sign in` : $localize`Unknown email tried: ${email}:email:`,
      true,
    );
    return message;
  }

  private logSignIn(user: User | null, text: string, failed = false): void {
    addActivity(this.store, {
      ...actorOf(user),
      type: 'sign-in',
      text,
      vendorId: null,
      device: deviceName(navigator.userAgent),
      ...(failed ? { failed } : {}),
    });
  }
}
