import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Drink } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export type DrinkDetails = Pick<Drink, 'name' | 'description' | 'price' | 'alcoholic'>;

/** The drinks menu of the hall, cinema, seminar hall or stadium that is open now. */
@Injectable({ providedIn: 'root' })
export class DrinksService {
  private readonly store = inject(MockStore);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly all = this.store.select('drinks');

  readonly menu = computed(() => {
    const id = this.session.property()?.id;
    return this.all().filter((d) => d.propertyId === id);
  });

  /** Why these details cannot be saved, or null when they can. */
  problem(d: DrinkDetails, id?: string): string | null {
    const name = d.name.trim().toLowerCase();
    if (!name) return $localize`Name the drink.`;
    if (!Number.isInteger(d.price) || d.price < 1 || d.price > 10_000)
      return $localize`Enter a price in whole rupees, up to ₹10,000.`;
    return this.menu().some((x) => x.id !== id && x.name.toLowerCase() === name)
      ? $localize`This name is already on the menu.`
      : null;
  }

  add(d: DrinkDetails): void {
    const propertyId = this.session.property()!.id;
    this.store.update('drinks', (list) => [
      ...list,
      { ...d, id: newId('dr'), propertyId, on: true },
    ]);
    this.log($localize`Added ${d.name}:name: to the drinks menu`);
  }

  /** Orders already placed keep the name and the price they were made with. */
  save(id: string, d: DrinkDetails): void {
    this.change(id, d);
    this.log($localize`Changed ${d.name}:name: on the drinks menu`);
  }

  toggle(d: Drink): void {
    this.change(d.id, { on: !d.on });
    this.log(
      $localize`Switched ${d.on ? $localize`off` : $localize`on`}:word: ${d.name}:name: on the drinks menu`,
    );
  }

  remove(d: Drink): void {
    this.store.update('drinks', (list) => list.filter((x) => x.id !== d.id));
    this.log($localize`Removed ${d.name}:name: from the drinks menu`);
  }

  private change(id: string, patch: Partial<Drink>): void {
    this.store.update('drinks', (list) => list.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  private log(text: string): void {
    this.activity.logFor(
      this.session.property()!.id,
      'selling',
      $localize`${text}:value: at {name}`,
    );
  }
}
