import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { ALL_IN_SERVICE, allUnits } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { DEMO_GUEST, DEMO_ID } from '../../core/data/oversight-seed';
import { ADVANCE_PARTS } from '../../core/data/price';
import { EVENT_TYPES } from '../../core/data/reference.data';
import { DURATION_IDS, durationLabel } from '../../core/data/spaces';
import { addDays, toMinutes, toTime, today } from '../../core/dates';
import type { BookingView, EventType, SpaceDuration, UnitStatus } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { SettingsService } from '../../core/services/settings.service';
import { SpacesService } from '../../core/services/spaces.service';
import { TokensService } from '../../core/services/tokens.service';
import { ToastService } from '../../core/services/toast.service';
import { sharedIdText } from '../../ui/booking-text';
import { InrPipe } from '../../ui/inr.pipe';
import { PriceBreakdownComponent } from '../../ui/price-breakdown.component';
import { ClockPipe } from '../../ui/time.pipe';
import { TermPipe } from '../../ui/term.pipe';

/** The guest's space picker at phone size. Each space is free or taken on its own. */
@Component({
  selector: 'app-space-preview',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    InrPipe,
    LayoutViewer,
    MatDialogModule,
    PriceBreakdownComponent,
  ],
  templateUrl: './space-preview.component.html',
  styleUrl: './guest-phone.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpacePreviewComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    payNowAndAt: (amount: unknown, advancePart: unknown, amount2: unknown) =>
      $localize`Pay ${amount}:amount: now (${advancePart}:advancePart:) and ${amount2}:amount2: at the venue`,
  };

  protected readonly data = inject<{ name: string; view: BookingView }>(MAT_DIALOG_DATA);
  protected readonly out = this.data.view.outOfService ?? ALL_IN_SERVICE;
  private readonly spaces = inject(SpacesService);
  private readonly wallet = inject(TokensService);
  private readonly toast = inject(ToastService);
  private readonly property = inject(PropertiesService).byId(this.data.view.propertyId)!;

  private readonly rules = inject(SettingsService).prices();

  private readonly firstDay = this.property.opensOn > today() ? this.property.opensOn : today();
  protected readonly dates = Array.from({ length: 21 }, (_, i) => addDays(this.firstDay, i));
  protected readonly durations = DURATION_IDS.map((id) => ({
    id,
    label: durationLabel(id, this.rules.durations[id].hours),
  }));
  /** Only the events this hall accepts, in the usual order. */
  protected readonly eventTypes = EVENT_TYPES.filter((t) => this.property.eventTypes.includes(t));
  protected readonly advancePart = ADVANCE_PARTS[this.rules.advancePart];
  protected readonly guestChoices = [10, 20, 40, 60, 80, 100, 150, 200, 300, 500];

  protected readonly date = signal(this.firstDay);
  protected readonly eventType = signal<EventType>(this.eventTypes[0] ?? 'Other');
  protected readonly code = signal('');
  protected readonly savedId = sharedIdText(DEMO_ID);
  protected readonly shareId = signal(true);
  /** What the demo guest can use on this order. */
  protected readonly tokens = computed(() => this.wallet.usable(DEMO_GUEST.id));
  protected readonly useTokens = signal(false);
  private readonly spend = computed(() => (this.useTokens() ? this.tokens() : 0));
  protected readonly duration = signal<SpaceDuration>('4-hours');
  protected readonly guests = signal(20);
  /** Start times that finish before the venue closes. */
  protected readonly times = computed(() => {
    const { opens, closes } = this.property.policies;
    const last =
      (closes === '00:00' ? 24 * 60 : toMinutes(closes)) -
      this.rules.durations[this.duration()].hours * 60;
    const out: string[] = [];
    for (let m = Math.ceil(toMinutes(opens) / 60) * 60; m <= last; m += 60) out.push(toTime(m));
    return out;
  });
  protected readonly time = linkedSignal<string[], string>({
    source: this.times,
    computation: (times, before) =>
      before && times.includes(before.value)
        ? before.value
        : (times.find((t) => t === '10:00') ?? times[0] ?? ''),
  });
  protected readonly floorId = signal('');
  protected readonly floor = computed(
    () =>
      this.data.view.draft.floors.find((f) => f.id === this.floorId()) ??
      this.data.view.draft.floors[0],
  );

  private readonly problems = computed(
    () =>
      new Map(
        allUnits(this.data.view.draft).map((u) => [
          u.unitId,
          this.spaces.problem(this.request(u.unitId)),
        ]),
      ),
  );
  /** Spaces too small for the party are shown as closed. */
  protected readonly statuses = computed<Record<string, UnitStatus>>(() =>
    Object.fromEntries(
      [...this.problems()].map(([id, p]): [string, UnitStatus] => [
        id,
        p
          ? p.kind === 'busy'
            ? 'booked'
            : 'closed'
          : id === this.pickedId()
            ? 'selected'
            : 'available',
      ]),
    ),
  );
  /** Clears itself when the date, time or party no longer suits the space. */
  private readonly pickedId = linkedSignal<ReturnType<typeof this.problems>, string | null>({
    source: this.problems,
    computation: (problems, before) =>
      before?.value && !problems.get(before.value) ? before.value : null,
  });
  protected readonly picked = computed(() => {
    const unit = allUnits(this.data.view.draft).find((u) => u.unitId === this.pickedId());
    if (!unit) return null;
    const quote = this.spaces.quote({
      ...this.request(unit.unitId),
      code: this.code(),
      tokens: this.spend(),
    });
    return { ...unit, quote };
  });
  protected readonly canBook = this.property.status === 'live' && !!this.data.view.versions.length;

  protected toggle(id: string | null): void {
    this.pickedId.update((now) => (now === id ? null : id));
  }

  protected book(): void {
    const space = this.picked()!;
    const result = this.spaces.book({
      ...this.request(space.unitId),
      eventType: this.eventType(),
      code: this.code(),
      shareId: this.shareId(),
      tokens: this.spend(),
    });
    this.toast.show(
      'problem' in result
        ? result.problem
        : $localize`${space.label}:label: is booked. The other spaces stay free. See it under Bookings.`,
    );
  }

  private request(spaceId: string) {
    return {
      propertyId: this.data.view.propertyId,
      spaceId,
      date: this.date(),
      time: this.time(),
      duration: this.duration(),
      guests: this.guests(),
    };
  }
}
