import { Injectable, inject } from '@angular/core';

import { actorOf, addActivity } from '../data/activity';
import { MockStore } from '../data/mock-store';
import type { ActivityType } from '../models';
import { SessionService } from './session.service';

/** Records who did what. The real API must write this log, so nobody can skip it. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);

  /** Newest first. */
  readonly all = this.store.select('activity');

  log(type: ActivityType, text: string, vendorId: string | null = null): void {
    addActivity(this.store, { ...actorOf(this.session.account()), type, text, vendorId });
  }

  /** Records something done to a property, with its name in place of `{name}`. */
  logFor(propertyId: string, type: ActivityType, text: string): void {
    const p = this.store
      .select('properties')()
      .find((x) => x.id === propertyId);
    const name = p?.name || `an untitled ${p?.type.toLowerCase() ?? 'property'}`;
    this.log(
      type,
      text.replace('{name}', () => name),
      p?.vendorId ?? null,
    );
  }
}
