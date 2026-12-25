import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  signal,
} from '@angular/core';
import {
  ALL_IN_SERVICE,
  type Layout,
  LayoutCategories,
  type LayoutOverrides,
  type LayoutUnit,
  type LayoutWords,
  type OutOfService,
  type ServiceTarget,
  type UnitStatus,
  layoutText,
  putBack,
  takeOut,
  withOverrides,
} from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { outOfServiceEnglish } from './english';

const plainWords = (): Pick<LayoutWords, 'one' | 'many' | 'outOfService'> => ({
  one: $localize`:@@layout.outOfService.place.one:place`,
  many: $localize`:@@layout.outOfService.place.many:places`,
  outOfService: $localize`:@@layout.words.outOfService:out of service`,
});

interface Group {
  key: string;
  title: string;
  names: string;
  reason: string;
  target: ServiceTarget;
}

/**
 * Marks seats, tables, spaces or whole stands as broken or under repair, and puts them back. Works with
 * every category. Content inside it is shown below the list.
 */
@Component({
  selector: 'byh-out-of-service',
  imports: [LayoutViewer],
  templateUrl: './out-of-service.html',
  styleUrl: './out-of-service.scss',
  // It shares its styles with the editor. All names start with lv-.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OutOfServiceEditor {
  private readonly categories = inject(LayoutCategories);
  protected readonly text = layoutText('outOfService', outOfServiceEnglish);

  /** The ID of a category the app listed with `provideLayouts`. */
  readonly categoryId = input.required<string>({ alias: 'category' });
  /** Settings of the category to replace here only. */
  readonly config = input<LayoutOverrides>({});
  readonly layout = input.required<Layout>();
  readonly outOfService = model<OutOfService>(ALL_IN_SERVICE);

  protected readonly words = computed(() => {
    const base = this.categories.get(this.categoryId());
    return base ? withOverrides(base, this.config()).words : plainWords();
  });

  protected readonly openId = signal('');
  protected readonly floor = computed(() => {
    const { floors } = this.layout();
    return floors.find((f) => f.id === this.openId()) ?? floors[0];
  });
  protected readonly floorOut = computed(() =>
    Object.hasOwn(this.outOfService().floors, this.floor().id),
  );
  protected readonly reason = signal('');

  /** In the order they were chosen. Another floor starts without a choice. */
  private readonly picked = linkedSignal<string | undefined, readonly string[]>({
    source: () => this.floor()?.id,
    computation: () => [],
  });
  protected readonly chosen = computed(() => {
    const units = new Map(this.floor().units.map((u) => [u.unitId, u]));
    return this.picked().flatMap((id) => units.get(id) ?? []);
  });
  protected readonly chosenOut = computed(() =>
    this.chosen().filter((u) => Object.hasOwn(this.outOfService().units, u.unitId)),
  );
  protected readonly row = computed(() => this.chosen().at(-1)?.row);
  protected readonly statuses = computed<Record<string, UnitStatus>>(() =>
    Object.fromEntries(this.picked().map((id) => [id, 'selected' as const])),
  );

  /** What is out, by floor and then by reason. */
  protected readonly groups = computed(() => {
    const { units, floors } = this.outOfService();
    const words = this.words();
    return this.layout().floors.flatMap((f): Group[] => {
      const byReason = new Map<string, LayoutUnit[]>();
      for (const u of f.units)
        if (Object.hasOwn(units, u.unitId))
          byReason.set(units[u.unitId], [...(byReason.get(units[u.unitId]) ?? []), u]);
      return [
        ...(Object.hasOwn(floors, f.id)
          ? [
              {
                key: f.id,
                title: f.label,
                names: this.text.all(f.units.length, words),
                reason: floors[f.id],
                target: { floors: [f.id] },
              },
            ]
          : []),
        ...[...byReason].map(([reason, list]) => ({
          key: `${f.id}/${reason}`,
          title: this.text.group(
            list.length,
            words,
            this.layout().floors.length > 1 ? f.label : '',
          ),
          names: this.names(list),
          reason,
          target: { units: this.ids(list) },
        })),
      ];
    });
  });

  protected names(units: readonly LayoutUnit[]): string {
    return units.map((u) => u.label).join(', ');
  }

  protected ids(units: readonly LayoutUnit[]): string[] {
    return units.map((u) => u.unitId);
  }

  protected toggle(id: string | null): void {
    if (!id || this.floorOut()) return;
    this.picked.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected chooseRow(row: string): void {
    const seats = this.ids(this.floor().units.filter((u) => u.row === row));
    this.picked.update((list) => [...new Set([...list, ...seats])]);
  }

  protected clear(): void {
    this.picked.set([]);
  }

  protected take(target: ServiceTarget): void {
    this.outOfService.update((out) => takeOut(out, target, this.reason().trim()));
    this.reason.set('');
    this.clear();
  }

  protected back(target: ServiceTarget): void {
    this.outOfService.update((out) => putBack(out, target));
    this.clear();
  }
}
