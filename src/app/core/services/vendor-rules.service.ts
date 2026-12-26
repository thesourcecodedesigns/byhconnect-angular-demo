import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { KIND_RULES, RULE_NAMES, startingRules, toPercent } from '../data/vendor-rules';
import type { Property, RuleId, VendorRules } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';
import { SettingsService } from './settings.service';

const whole = (n: number, min: number, max: number): boolean =>
  Number.isInteger(n) && n >= min && n <= max;
/** A share of a price in whole percent, from 1 to 100. */
const isShare = (n: number): boolean =>
  whole(toPercent(n), 1, 100) && Math.abs(n * 100 - toPercent(n)) < 1e-9;
const same = (a: object, b: object): boolean => {
  const [x, y] = [a, b] as Record<string, unknown>[];
  return Object.keys({ ...x, ...y }).every((k) => x[k] === y[k]);
};

/** The prices and rules a vendor sets for one property. */
@Injectable({ providedIn: 'root' })
export class VendorRulesService {
  private readonly store = inject(MockStore);
  private readonly settings = inject(SettingsService);
  private readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);

  /** What applies to a vendor that has not changed anything. */
  readonly starting = computed(() => startingRules(this.settings.all()));

  of(property: Property): VendorRules {
    return this.settings.rules(property);
  }

  /** Why one rule cannot be saved, or null when it can. */
  problem(id: RuleId, rules: VendorRules): string | null {
    const percent = $localize`Enter a whole percentage from 1 to 100.`;
    const range = (min: number, max: number) =>
      $localize`Enter a whole number from ${min}:min: to ${max}:max:.`;
    switch (id) {
      case 'lateCheckOut': {
        const r = rules.lateCheckOut;
        return !isShare(r.hourShare) ? percent : whole(r.maxHours, 1, 12) ? null : range(1, 12);
      }
      case 'extraNights':
        return whole(rules.extraNights.maxNights, 1, 30) ? null : range(1, 30);
      case 'extraHallHours': {
        const r = rules.extraHallHours;
        // Shorter than this, and no booking could ever get longer.
        const least = this.settings.hallLengths()['4-hours'].hours + 1;
        return !isShare(r.hourShare)
          ? percent
          : whole(r.maxHours, least, 24)
            ? null
            : range(least, 24);
      }
      case 'shortEvents': {
        const r = rules.shortEvents;
        if (!isShare(r.fourHours) || !isShare(r.halfDay)) return percent;
        return r.fourHours <= r.halfDay
          ? null
          : $localize`Half a day cannot cost less than a shorter event.`;
      }
      case 'hallAdvance':
        return whole(rules.hallAdvance.roundTo, 1, 10_000) ? null : range(1, 10_000);
      case 'tableHold':
        return whole(rules.tableHold.amount, 1, 10_000) ? null : range(1, 10_000);
      case 'payTime':
        return whole(rules.payTime.hours, 1, 72) ? null : range(1, 72);
      case 'dateLock':
        return null;
    }
  }

  /**
   * Applies to bookings made from now on. Only what differs from the starting rules is kept, so
   * the rest still follows the super admin's settings. Returns the reason when it cannot be saved.
   */
  save(property: Property, rules: VendorRules): string | null {
    if (!this.session.canManage() || property.id !== this.session.property()?.id)
      return $localize`Only an owner or a manager can change this.`;
    const ids = KIND_RULES[property.kind] ?? [];
    const problem = ids.map((id) => this.problem(id, rules)).find((p) => p);
    if (problem) return problem;
    const now = this.of(property);
    const changed = ids.filter((id) => !same(rules[id], now[id]));
    if (!changed.length) return null;
    const starting = this.starting();
    const own = Object.fromEntries(
      ids.filter((id) => !same(rules[id], starting[id])).map((id) => [id, rules[id]]),
    ) as Partial<VendorRules>;
    const version = {
      from: new Date().toISOString(),
      by: this.session.account()!.name,
      rules: own,
    };
    this.store.update('properties', (list) =>
      list.map((p) =>
        p.id === property.id ? { ...p, ruleVersions: [...(p.ruleVersions ?? []), version] } : p,
      ),
    );
    const names = changed.map((id) =>
      rules[id].enabled === now[id].enabled
        ? RULE_NAMES[id]
        : rules[id].enabled
          ? $localize`${RULE_NAMES[id]}:name: (on)`
          : $localize`${RULE_NAMES[id]}:name: (off)`,
    );
    this.activity.logFor(
      property.id,
      'listings',
      $localize`Changed the prices and rules of {name}: ${names.join(', ')}:names:`,
    );
    return null;
  }
}
