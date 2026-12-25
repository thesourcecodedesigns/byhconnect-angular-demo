import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Role } from '../models';
import { SessionService } from './session.service';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly all = this.store.select('members');

  readonly members = computed(() =>
    this.all().filter((m) => m.propertyId === this.session.property()?.id),
  );
  readonly activeOwners = computed(
    () => this.members().filter((m) => m.role === 'owner' && m.status === 'active').length,
  );

  invite(name: string, email: string, role: Role): void {
    const propertyId = this.session.property()!.id;
    this.store.update('members', (list) => [
      ...list,
      { id: newId('m'), propertyId, name, email, role, status: 'invited' },
    ]);
  }

  changeRole(id: string, role: Role): void {
    this.store.update('members', (list) => list.map((m) => (m.id === id ? { ...m, role } : m)));
  }

  remove(id: string): void {
    this.store.update('members', (list) => list.filter((m) => m.id !== id));
  }
}
