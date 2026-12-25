import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import type { Role } from '../models';
import { SessionService } from './session.service';
import { UsersService } from './users.service';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly users = inject(UsersService);
  private readonly all = this.store.select('members');

  readonly members = computed(() =>
    this.all().filter((m) => m.propertyId === this.session.property()?.id),
  );
  readonly activeOwners = computed(
    () => this.members().filter((m) => m.role === 'owner' && m.status === 'active').length,
  );

  invite(name: string, email: string, role: Role): void {
    this.users.addToTeam(this.session.property()!.id, name, email, role);
  }

  changeRole(id: string, role: Role): void {
    this.users.changeRole(id, role);
  }

  remove(id: string): void {
    this.users.removeFromTeam(id);
  }
}
