import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { fromEvent, map } from 'rxjs';

import { MAX_STANDS, standsOf } from '../../core/data/event-rules';
import { type LayoutProblem, allUnits } from '../../core/data/layout-checks';
import { type Aisles, maxSeatsPerRow, rowName } from '../../core/data/seat-map-templates';
import { newId } from '../../core/ids';
import type {
  Landmark,
  LandmarkKind,
  Layout,
  LayoutFloor,
  SeatMap,
  StandRing,
} from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { type ItemMove, LayoutViewComponent } from '../../layout-view/layout-view.component';
import { StadiumMapComponent } from '../../layout-view/stadium-map.component';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { LandmarkPanelComponent } from '../booking-view/landmark-panel.component';
import { LayoutHistory } from '../booking-view/layout-history';
import { LANDMARKS, newLandmark, resizeItem, turnItem } from '../booking-view/layout-items';
import { addRows, copyStand, moveStand, newLevel, newStand, redrawRow, rowsOf } from './seat-rows';

const MAX_TIERS = 6;

/** Draws the rows of a seat map. Every change is saved to the draft at once. */
@Component({
  selector: 'app-seat-map-editor',
  imports: [
    DatePipe,
    IconComponent,
    LandmarkPanelComponent,
    LayoutViewComponent,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    MatSelectModule,
    NgTemplateOutlet,
    StadiumMapComponent,
  ],
  templateUrl: './seat-map-editor.component.html',
  styleUrls: [
    '../booking-view/layout-editor.component.scss',
    './seat-map-editor.component.scss',
    './tier-dot.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class SeatMapEditorComponent {
  readonly map = input.required<SeatMap>();

  protected readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly landmarkKinds = LANDMARKS;
  protected readonly maxTiers = MAX_TIERS;
  protected readonly maxSeats = maxSeatsPerRow;
  /** Read from the service, because the input only catches up after a change is drawn. */
  protected readonly draft = computed(() => (this.service.map(this.map().id) ?? this.map()).draft);
  protected readonly history = new LayoutHistory(
    () => this.draft(),
    (next) => this.service.saveMapDraft(this.map().id, next),
  );

  protected readonly levelId = signal('');
  protected readonly floor = computed(
    () => this.draft().floors.find((f) => f.id === this.levelId()) ?? this.draft().floors[0],
  );
  protected readonly rows = computed(() => rowsOf(this.floor()));
  protected readonly total = computed(() => allUnits(this.draft()).length);

  protected readonly selectedId = signal<string | null>(null);
  protected readonly seat = computed(
    () => this.floor().units.find((u) => u.unitId === this.selectedId()) ?? null,
  );
  protected readonly row = computed(
    () => this.rows().find((r) => r.row === this.seat()?.row) ?? null,
  );
  protected readonly landmark = computed(
    () => this.floor().landmarks.find((l) => l.id === this.selectedId()) ?? null,
  );

  protected readonly problems = computed(() => this.service.mapProblems(this.map()));
  protected readonly problemIds = computed(
    () => new Set(this.problems().flatMap((p) => (p.itemId ? [p.itemId] : []))),
  );

  /** The rows the form below the plan will add. */
  private readonly firstTier = computed(() => this.floor().sections[0].id);
  protected readonly adding = linkedSignal({
    source: this.firstTier,
    computation: (tierId) => ({ count: 2, seats: 12, aisles: 1 as Aisles, tierId }),
  });

  private readonly narrow = window.matchMedia('(max-width: 47.99rem)');
  protected readonly isPhone = toSignal(
    fromEvent<MediaQueryListEvent>(this.narrow, 'change').pipe(map((e) => e.matches)),
    { initialValue: this.narrow.matches },
  );

  protected tier(id: string): { label: string; index: number } {
    const index = this.floor().sections.findIndex((s) => s.id === id);
    return { index, label: this.floor().sections[index]?.label ?? 'No tier' };
  }

  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) this.history.redo();
      else this.history.undo();
    } else if (
      (event.key === 'Delete' || event.key === 'Backspace') &&
      target.closest('app-layout-view') &&
      this.selectedId()
    ) {
      event.preventDefault();
      this.removeSelected();
    }
  }

  // Levels ---------------------------------------------------------------

  protected openLevel(id: string): void {
    this.levelId.set(id);
    this.selectedId.set(null);
  }

  protected openProblem(p: LayoutProblem): void {
    this.levelId.set(p.floorId);
    this.selectedId.set(p.itemId);
  }

  // Stands of a stadium --------------------------------------------------

  protected readonly maxStands = MAX_STANDS;
  protected readonly stands = computed(() => standsOf(this.draft()));
  protected readonly standProblems = computed(() => new Set(this.problems().map((p) => p.floorId)));
  /** The category of every row in this stand, or empty when they differ. */
  protected readonly standTier = computed(() => {
    const used = new Set(this.floor().units.map((u) => u.sectionId));
    return used.size === 1 ? [...used][0] : '';
  });

  protected addStand(copy: boolean): void {
    const id = newId('st');
    const { id: fromId } = this.floor();
    const taken = new Set(this.draft().floors.map((f) => f.label.toLowerCase()));
    let n = 0;
    while (taken.has(`stand ${rowName(n)}`.toLowerCase())) n++;
    const label = `Stand ${rowName(n)}`;
    this.history.commit((d) => {
      const at = d.floors.findIndex((f) => f.id === fromId);
      const from = d.floors[at];
      d.floors.splice(at + 1, 0, copy ? copyStand(id, label, from) : newStand(id, label, from));
    });
    this.openLevel(id);
  }

  protected moveStand(step: 1 | -1): void {
    const { id } = this.floor();
    this.history.commit((d) => moveStand(d, id, step));
  }

  protected setRing(ring: StandRing): void {
    this.edit((f) => void (f.stand!.ring = ring));
  }

  protected setGate(gate: string): void {
    this.edit((f) => void (f.stand!.gate = gate.trim()));
  }

  protected setStandTier(tierId: string): void {
    this.edit((f) => f.units.forEach((u) => (u.sectionId = tierId)));
  }

  protected addLevel(): void {
    const id = newId('lv');
    const taken = new Set(this.draft().floors.map((f) => f.label));
    const label =
      ['Balcony', 'Upper balcony'].find((l) => !taken.has(l)) ??
      `Level ${this.draft().floors.length + 1}`;
    this.history.commit((d) => void d.floors.push(newLevel(id, label, d.floors[0])));
    this.openLevel(id);
  }

  protected renameLevel(label: string): void {
    const name = label.trim();
    if (name) this.edit((f) => void (f.label = name));
  }

  protected async removeLevel(): Promise<void> {
    const level = this.floor();
    if (level.units.length) {
      const ok = await this.confirm.ask({
        title: `Remove ${level.label}?`,
        body: `Its ${level.units.length} seats are removed from the draft. You can undo this.`,
        action: level.stand ? 'Remove stand' : 'Remove level',
        danger: true,
      });
      if (!ok) return;
    }
    this.history.commit((d) => void (d.floors = d.floors.filter((f) => f.id !== level.id)));
    this.openLevel('');
  }

  // Rows -----------------------------------------------------------------

  protected setAdding(patch: Partial<ReturnType<typeof this.adding>>): void {
    this.adding.update((a) => {
      const next = { ...a, ...patch };
      return {
        ...next,
        count: Math.max(1, Math.min(20, Math.floor(next.count) || 1)),
        seats: Math.max(1, Math.min(maxSeatsPerRow(next.aisles), Math.floor(next.seats) || 1)),
      };
    });
  }

  protected add(): void {
    const prefix = newId('s');
    this.edit((floor, layout) => addRows(floor, layout, prefix, this.adding()));
    this.selectedId.set(this.floor().units.find((u) => u.unitId.startsWith(prefix))!.unitId);
  }

  protected redraw(change: { size?: number; aisles?: Aisles }): void {
    const row = this.row()!;
    const prefix = newId('s');
    this.edit((floor) => redrawRow(floor, prefix, row, change));
    if (!this.seat())
      this.selectedId.set(this.floor().units.find((u) => u.row === row.row)!.unitId);
  }

  protected setTier(sectionId: string): void {
    const row = this.row()!.row;
    this.edit((floor) => {
      for (const u of floor.units) if (u.row === row) u.sectionId = sectionId;
    });
  }

  protected renameRow(field: HTMLInputElement): void {
    const row = this.row()!.row;
    const name = field.value.trim().toUpperCase();
    if (name === row) return;
    // Every stand of a stadium has its own row names.
    const rivals = this.floor().stand ? this.floor().units : allUnits(this.draft());
    const taken = rivals.some((u) => u.row === name);
    if (!/^[A-Z]{1,3}$/.test(name) || taken) {
      this.toast.show(taken ? `Row ${name} already exists` : 'Use 1 to 3 letters for a row');
      field.value = row;
      return;
    }
    this.edit((floor) => {
      for (const u of floor.units)
        if (u.row === row) Object.assign(u, { row: name, label: name + u.label.slice(row.length) });
    });
  }

  protected removeSeat(): void {
    const id = this.selectedId();
    const next = this.row()!.seats.find((s) => s.unitId !== id)?.unitId ?? null;
    this.edit((floor) => void (floor.units = floor.units.filter((u) => u.unitId !== id)));
    this.selectedId.set(next);
  }

  protected removeRow(row: string): void {
    this.edit((floor) => void (floor.units = floor.units.filter((u) => u.row !== row)));
    this.selectedId.set(null);
  }

  protected removeSelected(): void {
    if (this.seat()) this.removeSeat();
    else {
      const id = this.selectedId();
      this.edit((floor) => void (floor.landmarks = floor.landmarks.filter((l) => l.id !== id)));
      this.selectedId.set(null);
    }
  }

  protected move(m: ItemMove): void {
    this.edit((floor) => {
      const items = m.id.startsWith('row:')
        ? floor.units.filter((u) => u.row === m.id.slice(4))
        : floor.landmarks.filter((l) => l.id === m.id);
      for (const i of items) {
        i.x += m.dx;
        i.y += m.dy;
      }
    });
  }

  // Tiers are shared by every level --------------------------------------

  protected addTier(label: string): boolean {
    const name = label.trim();
    if (!name) return false;
    const id = newId('t');
    this.history.commit((d) => d.floors.forEach((f) => f.sections.push({ id, label: name })));
    return true;
  }

  protected renameTier(id: string, label: string): void {
    const name = label.trim();
    if (name)
      this.history.commit((d) =>
        d.floors.forEach((f) => (f.sections.find((s) => s.id === id)!.label = name)),
      );
  }

  protected removeTier(id: string): void {
    if (allUnits(this.draft()).some((u) => u.sectionId === id)) {
      this.toast.show('Move its rows to another tier first');
      return;
    }
    this.history.commit((d) =>
      d.floors.forEach((f) => (f.sections = f.sections.filter((s) => s.id !== id))),
    );
  }

  // Landmarks ------------------------------------------------------------

  protected addLandmark(kind: LandmarkKind): void {
    let id = '';
    this.edit((floor) => {
      const landmark = newLandmark(floor, kind);
      id = landmark.id;
      floor.landmarks.push(landmark);
    });
    this.selectedId.set(id);
  }

  protected editLandmark(id: string, patch: Partial<Landmark>): void {
    this.edit((floor) =>
      resizeItem(
        floor.landmarks.find((l) => l.id === id)!,
        floor,
        patch,
      ),
    );
  }

  protected turnLandmark(id: string): void {
    this.edit((floor) =>
      turnItem(
        floor.landmarks.find((l) => l.id === id)!,
        floor,
      ),
    );
  }

  protected resizeLevel(height: number): void {
    this.edit((floor) => void (floor.height = Math.max(8, Math.min(80, height))));
  }

  /** Forgets undo steps, for example after an earlier version is restored. */
  resetHistory(): void {
    this.history.clear();
    this.selectedId.set(null);
  }

  private edit(change: (floor: LayoutFloor, layout: Layout) => void): void {
    this.history.editFloor(this.floor().id, change);
  }
}
