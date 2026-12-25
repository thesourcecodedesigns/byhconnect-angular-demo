import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { sectionKey } from '../../core/data/layout-checks';
import { today } from '../../core/dates';
import type { ViewOptions, ViewVersion } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { GuestPreviewComponent } from './guest-preview.component';
import { SpacePreviewComponent } from '../spaces/space-preview.component';
import { SpaceRatesComponent } from '../spaces/space-rates.component';
import { LayoutEditorComponent } from './layout-editor.component';

type Tab = 'plan' | 'rates' | 'options' | 'closures' | 'versions';

@Component({
  selector: 'app-booking-view-page',
  imports: [
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutEditorComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    SpaceRatesComponent,
  ],
  templateUrl: './booking-view.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingViewPage {
  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingViewService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);
  private readonly editor = viewChild(LayoutEditorComponent);

  protected readonly property = this.session.property;
  protected readonly view = this.service.current;
  protected readonly isLive = computed(() => this.property()?.status === 'live');
  protected readonly day = today();
  private readonly settings = inject(SettingsService);
  protected readonly hold = computed(() => this.settings.all().tableHold);

  private readonly propertyId = computed(() => this.property()?.id);
  /** Goes back to the plan when another property is opened. */
  private readonly chosenTab = linkedSignal<string | undefined, Tab>({
    source: this.propertyId,
    computation: () => 'plan',
  });
  /** Front desk staff may only close tables. */
  protected readonly tab = computed<Tab>(() =>
    this.session.canManage() ? (this.view() ? this.chosenTab() : 'plan') : 'closures',
  );
  protected readonly isHall = computed(() => this.property()?.kind === 'hall');
  protected readonly word = computed(() => (this.isHall() ? 'space' : 'table'));
  protected readonly tabs = computed<{ id: Tab; label: string }[]>(() => [
    { id: 'plan', label: this.isHall() ? 'Space plan' : 'Table plan' },
    this.isHall()
      ? { id: 'rates', label: 'Space rates' }
      : { id: 'options', label: 'Booking options' },
    { id: 'closures', label: `Closed ${this.word()}s` },
    { id: 'versions', label: 'Versions' },
  ]);

  protected readonly problemCount = computed(() => {
    const v = this.view();
    return v ? this.service.problems(v, v.draft).length : 0;
  });
  protected readonly hasChanges = computed(() => {
    const v = this.view();
    return !!v && JSON.stringify(v.draft) !== JSON.stringify(v.versions[0]?.layout);
  });

  protected readonly options = linkedSignal<ViewOptions | null>(() => this.view()?.options ?? null);
  protected readonly optionsProblem = computed(() => {
    const o = this.options();
    if (!o) return null;
    if (!o.firstSlot || !o.lastSlot || o.firstSlot >= o.lastSlot)
      return 'The last slot must be after the first slot.';
    if (o.minParty < 1 || o.maxParty < o.minParty)
      return 'The largest party must be at least as big as the smallest.';
    if (o.maxParty > 8) return 'One booking takes up to 8 people.';
    return null;
  });

  /** Tables and sections guests can book now. */
  protected readonly closable = computed(() => {
    const layout = this.view()?.versions[0]?.layout ?? this.view()?.draft;
    return (layout?.floors ?? []).map((f) => ({
      label: f.label,
      sections: f.sections
        .filter((s) => f.units.some((u) => u.sectionId === s.id))
        .map((s) => ({
          value: `section:${sectionKey(f.id, s.id)}`,
          label: `${s.label}, ${f.label}`,
        })),
      units: f.units.map((u) => ({
        value: `unit:${u.unitId}`,
        label: this.isHall() ? u.label : `Table ${u.label}`,
      })),
    }));
  });
  protected readonly closing = signal({ target: '', from: today(), to: today(), reason: '' });
  protected readonly closingReady = computed(() => {
    const c = this.closing();
    return !!c.target && !!c.from && c.to >= c.from && !!c.reason.trim();
  });
  protected readonly closures = computed(() =>
    (this.view()?.closures ?? []).filter((c) => c.to >= this.day),
  );

  protected openTab(tab: Tab): void {
    this.chosenTab.set(tab);
  }

  protected preview(): void {
    const data = { name: this.property()!.name, view: this.view() };
    this.dialog.open<unknown>(this.isHall() ? SpacePreviewComponent : GuestPreviewComponent, {
      data,
      width: '28rem',
      maxWidth: '96vw',
      autoFocus: 'dialog',
    });
  }

  protected publish(): void {
    const n = this.service.publish(this.property()!.id);
    this.toast.show(`Version ${n} is live. Guests see the new plan now.`);
  }

  protected setOption(patch: Partial<ViewOptions>): void {
    this.options.update((o) => (o ? { ...o, ...patch } : o));
  }

  protected saveOptions(): void {
    this.service.saveOptions(this.property()!.id, this.options()!);
    this.toast.show('Booking options saved');
  }

  protected setClosing(patch: Partial<ReturnType<typeof this.closing>>): void {
    this.closing.update((c) => ({ ...c, ...patch }));
  }

  protected close(): void {
    const { target, from, to, reason } = this.closing();
    const [kind, targetId] = [
      target.slice(0, target.indexOf(':')),
      target.slice(target.indexOf(':') + 1),
    ];
    const label = this.closable()
      .flatMap((f) => [...f.sections, ...f.units])
      .find((o) => o.value === target)!.label;
    this.service.close(this.property()!.id, {
      target: kind as 'unit' | 'section',
      targetId,
      label,
      from,
      to,
      reason: reason.trim(),
    });
    this.closing.set({ target: '', from: this.day, to: this.day, reason: '' });
    this.toast.show(`${label} closed. Existing bookings are not changed.`);
  }

  protected reopen(id: string, label: string): void {
    this.service.reopen(this.property()!.id, id);
    this.toast.show(`${label} is open again`);
  }

  protected unitCount(v: ViewVersion): number {
    return v.layout.floors.reduce((sum, f) => sum + f.units.length, 0);
  }

  protected async restore(v: ViewVersion): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Copy version ${v.number} into the draft?`,
      body: 'Your current draft is replaced. Guests see no change until you publish.',
      action: 'Replace draft',
    });
    if (!ok) return;
    this.service.saveDraft(this.property()!.id, structuredClone(v.layout));
    this.editor()?.resetHistory();
    this.chosenTab.set('plan');
    this.toast.show(`Version ${v.number} is now your draft`);
  }
}
