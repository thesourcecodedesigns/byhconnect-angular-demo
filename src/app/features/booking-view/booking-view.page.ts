import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { type OutOfService, sectionKey } from '@byh/layout';

import { countOf } from '../../core/language';
import { today } from '../../core/dates';
import { planCategory } from '../../core/data/layout-category';
import { bookedLayout } from '../../core/data/out-of-service';
import type { TableFilter, UnitClosure, ViewOptions, ViewVersion } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { SessionService } from '../../core/services/session.service';
import { tableHold } from '../../core/data/vendor-rules';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ServicePanelComponent } from '../../ui/service-panel.component';
import { ClockPipe } from '../../ui/time.pipe';
import { GuestPreviewComponent } from './guest-preview.component';
import { SpacePreviewComponent } from '../spaces/space-preview.component';
import { SpaceRatesComponent } from '../spaces/space-rates.component';
import { PlanEditorComponent } from './plan-editor.component';

const FILTERS: { id: TableFilter; label: string }[] = [
  { id: 'section', label: $localize`Section, such as the terrace` },
  { id: 'size', label: $localize`Table size` },
  { id: 'number', label: $localize`Table number` },
];

const NO_CLOSING = () => ({
  target: '',
  from: today(),
  to: today(),
  allDay: true,
  start: '15:00',
  end: '18:00',
  reason: '',
});

type Tab = 'plan' | 'rates' | 'options' | 'closures' | 'service' | 'versions';

@Component({
  selector: 'app-booking-view-page',
  imports: [
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    PlanEditorComponent,
    ServicePanelComponent,
    SpaceRatesComponent,
  ],
  templateUrl: './booking-view.page.html',
  styles: `
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      padding: 0 0 0.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingViewPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    drawYourSpacesGuests: $localize`Draw your spaces. Guests book each one on its own.`,
    drawYourFloorsAnd: $localize`Draw your floors and tables. Guests pick a table from this plan.`,
    takesHold: (amount: unknown) => $localize`Every table booking takes a ${amount}:amount: hold.`,
    takesNoHold: $localize`Guests book a table without paying.`,
    yourProperty: $localize`your property`,
    fixToPublish: (problemCount: unknown) =>
      $localize`Fix ${problemCount}:problemCount: to publish`,
    publish: $localize`Publish`,
    to: (date: unknown) => $localize` to ${date}:date:`,
    to2: (clock: unknown, clock2: unknown) => $localize`${clock}:clock: to ${clock2}:clock2:`,
    allDay: $localize`all day`,
    floor: (label: unknown) => $localize`Floor ${label}:label:`,
    floor2: $localize`floor`,
    floors: $localize`floors`,
  };

  protected readonly session = inject(SessionService);
  private readonly service = inject(BookingViewService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);

  protected readonly property = this.session.property;
  protected readonly view = this.service.current;
  protected readonly isLive = computed(() => this.property()?.status === 'live');
  protected readonly day = today();
  private readonly settings = inject(SettingsService);
  protected readonly hold = computed(() =>
    tableHold(this.settings.rules(this.property() ?? undefined)),
  );

  private readonly propertyId = computed(() => this.property()?.id);
  /** Goes back to the first tab when another property is opened. */
  private readonly chosenTab = linkedSignal<string | undefined, Tab>({
    source: this.propertyId,
    computation: () => 'plan',
  });
  /** Front desk staff may only close tables and take them out of service. */
  protected readonly tab = computed<Tab>(() => {
    if (this.session.canManage()) return this.view() ? this.chosenTab() : 'plan';
    return this.view() && this.chosenTab() === 'service' ? 'service' : 'closures';
  });
  protected readonly isHall = computed(() => this.property()?.kind === 'hall');
  protected readonly count = countOf;
  protected readonly word = computed(() => (this.isHall() ? $localize`space` : $localize`table`));
  protected readonly tabs = computed<{ id: Tab; label: string }[]>(() => {
    const daily: { id: Tab; label: string }[] = [
      { id: 'closures', label: $localize`Closures` },
      { id: 'service', label: $localize`Out of service` },
    ];
    if (!this.session.canManage()) return daily;
    return [
      { id: 'plan', label: this.isHall() ? $localize`Space plan` : $localize`Table plan` },
      this.isHall()
        ? { id: 'rates', label: $localize`Space rates` }
        : { id: 'options', label: $localize`Booking options` },
      ...daily,
      { id: 'versions', label: $localize`Versions` },
    ];
  });

  protected readonly category = computed(() => planCategory(this.view()!.draft.viewType));
  protected readonly bookedPlan = computed(() => bookedLayout(this.view()!));
  protected readonly affected = computed(() => this.service.outBookings(this.propertyId() ?? ''));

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
      return $localize`The last slot must be after the first slot.`;
    if (o.minParty < 1 || o.maxParty < o.minParty)
      return $localize`The largest party must be at least as big as the smallest.`;
    if (o.maxParty > 8) return $localize`One booking takes up to 8 people.`;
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
        label: this.isHall() ? u.label : $localize`Table ${u.label}:label:`,
      })),
    }));
  });
  protected readonly filterChoices = FILTERS;
  protected readonly wholePlace = computed(() => $localize`All of ${this.property()?.name}:name:`);
  protected readonly closing = signal(NO_CLOSING());
  private readonly closure = computed<Omit<UnitClosure, 'id'>>(() => {
    const { target, from, to, allDay, start, end, reason } = this.closing();
    const cut = target.indexOf(':');
    const units = this.closable().flatMap((f) => [...f.sections, ...f.units]);
    return {
      target: (target.slice(0, cut) || 'unit') as UnitClosure['target'],
      targetId: target.slice(cut + 1),
      label: units.find((o) => o.value === target)?.label ?? this.wholePlace(),
      from,
      to,
      hours: allDay ? null : { from: start, to: end },
      reason: reason.trim(),
    };
  });
  protected readonly closingProblem = computed(() => this.service.closureProblem(this.closure()));
  /** Bookings that are already made for the time being closed. */
  protected readonly booked = computed(() => {
    const id = this.property()?.id;
    return id && this.closing().target ? this.service.bookedDuring(id, this.closure()).length : 0;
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
    this.toast.show($localize`Version ${n}:count: is live. Guests see the new plan now.`);
  }

  protected setOption(patch: Partial<ViewOptions>): void {
    this.options.update((o) => (o ? { ...o, ...patch } : o));
  }

  protected setFilter(id: TableFilter, on: boolean): void {
    this.options.update((o) =>
      o
        ? {
            ...o,
            filters: FILTERS.map((f) => f.id).filter((f) =>
              f === id ? on : o.filters.includes(f),
            ),
          }
        : o,
    );
  }

  protected saveOptions(): void {
    this.service.saveOptions(this.property()!.id, this.options()!);
    this.toast.show($localize`Booking options saved`);
  }

  protected setClosing(patch: Partial<ReturnType<typeof this.closing>>): void {
    this.closing.update((c) => ({ ...c, ...patch }));
  }

  protected close(): void {
    if (this.closingProblem()) return;
    const closure = this.closure();
    this.service.close(this.property()!.id, closure);
    this.closing.set(NO_CLOSING());
    this.toast.show($localize`${closure.label}:label: closed. Existing bookings are not changed.`);
  }

  protected reopen(id: string, label: string): void {
    this.service.reopen(this.property()!.id, id);
    this.toast.show($localize`${label}:label: is open again`);
  }

  protected setOutOfService(out: OutOfService): void {
    this.service.setOutOfService(this.property()!.id, out);
  }

  protected unitCount(v: ViewVersion): number {
    return v.layout.floors.reduce((sum, f) => sum + f.units.length, 0);
  }

  protected async restore(v: ViewVersion): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Copy version ${v.number}:number: into the draft?`,
      body: $localize`Your current draft is replaced. Guests see no change until you publish.`,
      action: $localize`Replace draft`,
    });
    if (!ok) return;
    this.service.saveDraft(this.property()!.id, structuredClone(v.layout));
    this.chosenTab.set('plan');
    this.toast.show($localize`Version ${v.number}:number: is now your draft`);
  }
}
