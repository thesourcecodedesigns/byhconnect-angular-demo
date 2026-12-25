import { Injectable, computed, inject } from '@angular/core';

import { term } from '../data/terms';
import { PRESETS } from '../data/access';
import { ROLE_LABELS } from '../data/reference.data';
import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Access, AccountKind, Member, Role, User } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export const KIND_LABELS: Record<AccountKind, string> = {
  admin: $localize`Super admin`,
  staff: $localize`Book Your Hour staff`,
  partner: $localize`Partner`,
};

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly members = this.store.select('members');
  private readonly vendors = this.store.select('vendors');
  private readonly properties = this.store.select('properties');

  readonly all = this.store.select('users');

  /** Everyone, with the places each person works at. */
  readonly withPlaces = computed(() => {
    const names = new Map(
      this.properties().map((p) => [
        p.id,
        p.name || $localize`Untitled ${term(p.type).toLowerCase()}:type:`,
      ]),
    );
    return this.all().map((user) => ({
      user,
      owns: this.vendors().filter(
        (v) => v.ownerEmail === user.email && !['pending', 'declined'].includes(v.status),
      ),
      places: this.members()
        .filter((m) => m.email === user.email)
        .map((member) => ({
          member,
          name: names.get(member.propertyId) ?? $localize`Unknown property`,
        })),
    }));
  });

  byEmail(email: string): User | undefined {
    return this.all().find((u) => u.email === email);
  }

  /** Adds an account unless this email has one. */
  ensure(name: string, email: string, mobile = '', kind: AccountKind = 'partner'): void {
    if (this.byEmail(email)) return;
    this.store.update('users', (list) => [
      ...list,
      {
        email,
        name,
        mobile,
        kind,
        status: 'invited',
        addedAt: new Date().toISOString(),
        lastSignInAt: null,
        ...(kind === 'staff' ? { access: PRESETS[0].access } : {}),
      },
    ]);
  }

  /** Adds a super admin or a member of Book Your Hour staff. */
  addPlatformUser(name: string, email: string, kind: 'admin' | 'staff'): void {
    this.ensure(name, email, '', kind);
    this.activity.log('users', $localize`Added ${name}:name: as ${KIND_LABELS[kind]}:kind:`);
  }

  /** Why this person cannot join a property's team, or null when they can. */
  teamProblem(email: string, propertyId: string): string | null {
    const wanted = email.trim().toLowerCase();
    if (this.members().some((m) => m.email === wanted && m.propertyId === propertyId))
      return $localize`This person is already on the team`;
    const user = this.byEmail(wanted);
    return user && user.kind !== 'partner' ? $localize`This email belongs to Book Your Hour` : null;
  }

  addToTeam(propertyId: string, name: string, email: string, role: Role): void {
    this.ensure(name, email);
    const user = this.byEmail(email)!;
    this.store.update('members', (list) => [
      ...list,
      {
        id: newId('m'),
        propertyId,
        name: user.name,
        email,
        role,
        status: user.status === 'invited' ? 'invited' : 'active',
      },
    ]);
    this.activity.logFor(propertyId, 'users', $localize`Added ${user.name}:name: to {name}`);
  }

  changeRole(memberId: string, role: Role): void {
    const m = this.members().find((x) => x.id === memberId)!;
    this.store.update('members', (list) =>
      list.map((x) => (x.id === memberId ? { ...x, role } : x)),
    );
    this.activity.logFor(
      m.propertyId,
      'users',
      $localize`Made ${m.name}:name: ${ROLE_LABELS[role].toLowerCase()}:role: at {name}`,
    );
  }

  removeFromTeam(memberId: string): void {
    const m = this.members().find((x) => x.id === memberId)!;
    this.store.update('members', (list) => list.filter((x) => x.id !== memberId));
    this.activity.logFor(m.propertyId, 'users', $localize`Removed ${m.name}:name: from {name}`);
  }

  /** A property always keeps at least one owner. */
  isLastOwner(m: Member): boolean {
    return (
      m.role === 'owner' &&
      m.status === 'active' &&
      !this.members().some(
        (x) =>
          x.id !== m.id &&
          x.propertyId === m.propertyId &&
          x.role === 'owner' &&
          x.status === 'active',
      )
    );
  }

  isMe(user: User): boolean {
    return user.email === this.session.account()?.email;
  }

  /** Why the account cannot be removed, or null when it can. */
  removeProblem(user: User): string | null {
    if (this.isMe(user)) return $localize`You cannot remove your own account.`;
    if (this.vendors().some((v) => v.ownerEmail === user.email && v.status !== 'declined'))
      return $localize`This person owns a business. Remove the vendor instead.`;
    if (this.members().some((m) => m.email === user.email && this.isLastOwner(m)))
      return $localize`This person is the only owner of a property. Add another owner first.`;
    return null;
  }

  /** Only a super admin can change the accounts of Book Your Hour itself. */
  mayChange(user: User): boolean {
    return this.session.isAdmin() || (user.kind === 'partner' && this.session.can('users'));
  }

  setAccess(user: User, access: Access): void {
    if (!this.session.isAdmin() || user.kind !== 'staff') return;
    this.change(user.email, { access });
    this.activity.log('users', $localize`Changed what ${user.name}:name: can see and do`);
  }

  setOff(user: User, off: boolean): void {
    if (this.isMe(user) || !this.mayChange(user)) return;
    this.change(user.email, {
      status: off ? 'off' : user.lastSignInAt ? 'active' : 'invited',
    });
    this.activity.log(
      'users',
      $localize`Turned ${off ? $localize`off` : $localize`on`}:word: sign-in for ${user.name}:name:`,
    );
  }

  setKind(user: User, kind: 'admin' | 'staff'): void {
    if (this.isMe(user) || user.kind === 'partner' || !this.session.isAdmin()) return;
    this.change(user.email, {
      kind,
      access: kind === 'staff' ? (user.access ?? PRESETS[0].access) : undefined,
    });
    this.activity.log('users', $localize`Made ${user.name}:name: ${KIND_LABELS[kind]}:kind:`);
  }

  saveContact(user: User, name: string, mobile: string): void {
    this.setContact(user.email, name, mobile);
    this.activity.log('users', $localize`Changed the contact details of ${name}:name:`);
  }

  /** Keeps the account, the teams and the business in step. */
  setContact(email: string, name: string, mobile: string): void {
    this.change(email, { name, mobile });
    this.store.update('members', (list) =>
      list.map((m) => (m.email === email ? { ...m, name } : m)),
    );
    this.store.update('vendors', (list) =>
      list.map((v) => (v.ownerEmail === email ? { ...v, ownerName: name, mobile } : v)),
    );
  }

  remove(user: User): void {
    if (this.removeProblem(user) || !this.mayChange(user)) return;
    this.store.update('members', (list) => list.filter((m) => m.email !== user.email));
    this.store.update('users', (list) => list.filter((u) => u.email !== user.email));
    this.activity.log('users', $localize`Removed the account of ${user.name}:name:`);
  }

  private change(email: string, patch: Partial<User>): void {
    this.store.update('users', (list) =>
      list.map((u) => (u.email === email ? { ...u, ...patch } : u)),
    );
  }
}
