import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { allUnits, standsOf, tiersOf } from '@byh/layout';
import { LayoutViewer } from '@byh/layout/viewer';

import { DOCUMENT_NAMES, expiryText } from '../../core/data/documents';
import { planCategory, seatCategory } from '../../core/data/layout-category';
import { STEPS, stepTitle } from '../../core/data/listing-quality';
import { MockStore } from '../../core/data/mock-store';
import { isSeated } from '../../core/data/reference.data';
import type { Photo, StepId } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { DocumentsService } from '../../core/services/documents.service';
import { EventsService } from '../../core/services/events.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { MapPinComponent } from '../../ui/map-pin.component';
import { mask } from '../../ui/mask';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-review-detail-page',
  imports: [
    TermPipe,
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutViewer,
    MapPinComponent,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    StatusTagComponent,
  ],
  templateUrl: './review-detail.page.html',
  styleUrl: './review-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewDetailPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    untitled: (type: unknown) => $localize`Untitled ${type}:type:`,
    inText: (city: unknown) => $localize` in ${city}:city:`,
    noDescription: $localize`No description.`,
    notGiven: $localize`Not given`,
    newText: $localize`New`,
    aBusiness: $localize`A business`,
    anIndividual: $localize`An individual`,
    whoLivesThere: $localize` who lives there`,
    verified: $localize` (verified)`,
    star: $localize` star`,
    stars: $localize` stars`,
    noStarRating: $localize`No star rating`,
    unit: $localize`unit`,
    units: $localize`units`,
    bedsNotGiven: $localize`beds not given`,
    problem: $localize`problem`,
    problems: $localize`problems`,
    spaces: $localize`spaces`,
    tables: $localize`tables`,
    space: $localize`space`,
    table: $localize`table`,
    noneChosen: $localize`None chosen`,
    none: $localize`None`,
    allowed: $localize`Allowed`,
    notAllowed: $localize`Not allowed`,
    withBreakfast: $localize`, with breakfast`,
    noPriceYet: $localize`No price yet`,
    aDay: (amount: unknown) => $localize`${amount}:amount: a day`,
    noRateYet: $localize`No rate yet`,
    vegetarian: $localize`Vegetarian`,
    nonVegetarian: $localize`Non-vegetarian`,
    notAdded: $localize`Not added`,
    notRegistered: $localize`Not registered`,
    comment: $localize`comment`,
    comments: $localize`comments`,
  };

  readonly id = input.required<string>();

  private readonly service = inject(PropertiesService);
  private readonly views = inject(BookingViewService);
  private readonly events = inject(EventsService);
  private readonly seatMaps = inject(MockStore).select('seatMaps');
  private readonly settings = inject(SettingsService);
  private readonly toast = inject(ToastService);
  private readonly documents = inject(DocumentsService);
  private readonly confirm = inject(ConfirmService);

  private readonly vendors = inject(VendorsService);
  private readonly session = inject(SessionService);
  protected readonly canChange = computed(() => this.session.can('listings'));

  protected readonly vendor = computed(() => this.vendors.byId(this.property()?.vendorId ?? ''));
  protected readonly vendorOff = computed(() => this.vendor()?.status !== 'active');

  protected readonly planCategory = planCategory;
  protected readonly seatCategory = seatCategory;
  protected readonly steps = STEPS;
  protected readonly stepTitle = stepTitle;
  protected readonly mask = mask;
  protected readonly property = computed(() => this.service.byId(this.id()));
  protected readonly view = computed(() => this.views.forProperty(this.id()));
  protected readonly seated = computed(() => isSeated(this.property()?.kind));
  /** The stand of a stadium whose seats are shown. */
  protected readonly standId = signal('');
  /** The screens of a cinema, the rooms of a seminar hall or the ground of a stadium, with their usual prices. */
  protected readonly maps = computed(() =>
    this.seatMaps()
      .filter((m) => m.propertyId === this.id())
      .map((m) => ({
        ...m,
        stands: standsOf(m.draft),
        floors: m.draft.floors.filter((f) => !f.stand || f.id === this.standId()),
        tiers: tiersOf(m.draft).map((t) => ({ ...t, price: m.prices?.[t.id] ?? 0 })),
      })),
  );
  protected readonly problems = computed(() => {
    if (this.seated())
      return this.maps().flatMap((m) =>
        this.events.mapProblems(m).map((p) => ({ ...p, message: `${m.name}: ${p.message}` })),
      );
    const v = this.view();
    return v ? this.views.problems(v, v.draft) : [];
  });
  protected readonly spaces = computed(() => {
    const v = this.view();
    return v ? allUnits(v.draft).map((u) => ({ ...u, rate: v.dayRates[u.unitId] ?? 0 })) : [];
  });
  protected readonly policy = computed(() => {
    const p = this.property()!;
    const policy = this.settings.policyOf(p);
    return `${policy.name}. ${policy.text}`;
  });
  protected readonly reviewing = computed(
    () => this.canChange() && this.property()?.status === 'in-review',
  );
  /** External links open only when they are plain https addresses. */
  protected readonly safeLink = computed(() =>
    /^https:\/\//.test(this.property()?.externalLink ?? '') ? this.property()!.externalLink : null,
  );

  protected readonly expiring = computed(() => this.documents.of(this.property()!));
  protected readonly documentNames = DOCUMENT_NAMES;
  protected readonly expiryText = expiryText;
  protected readonly showDocuments = signal(false);
  protected readonly comments = signal<Partial<Record<StepId, string>>>({});
  protected readonly commentList = computed(() =>
    STEPS.map((s) => ({ step: s.id, text: this.comments()[s.id]?.trim() ?? '' })).filter(
      (c) => c.text,
    ),
  );

  /** ", Deluxe room" for a photo of one room type, or nothing. */
  protected roomName(photo: Photo): string {
    const room = this.property()?.roomTypes.find((r) => r.id === photo.roomTypeId);
    return room ? `, ${room.name}` : '';
  }

  protected setComment(step: StepId, text: string): void {
    this.comments.update((c) => ({ ...c, [step]: text }));
  }

  protected reveal(): void {
    this.service.logDocumentView(this.id());
    this.showDocuments.set(true);
  }

  protected async approve(): Promise<void> {
    const p = this.property()!;
    const notes = this.commentList().length;
    const ok = await this.confirm.ask({
      title: $localize`Approve ${p.name}:name:?`,
      body: $localize`Guests can find and book it at once.${notes ? $localize` Your comments are not sent.` : ''}:word:`,
      action: $localize`Approve and go live`,
    });
    if (!ok) return;
    if (this.view() && !this.view()!.versions.length) this.views.publish(p.id);
    if (this.seated()) this.events.publishNew(p.id);
    this.service.approve(p.id);
    this.comments.set({});
    this.toast.show($localize`${p.name}:name: is live`);
  }

  protected requestChanges(): void {
    const p = this.property()!;
    this.service.requestChanges(p.id, this.commentList());
    this.comments.set({});
    this.toast.show($localize`Comments sent. ${p.name}:name: is back with the partner.`);
  }

  protected async suspend(): Promise<void> {
    const p = this.property()!;
    const reason = await this.confirm.ask({
      title: $localize`Suspend ${p.name}:name:?`,
      body: $localize`Guests can no longer find it. Existing bookings still stand.`,
      action: $localize`Suspend listing`,
      danger: true,
      reasonLabel: $localize`Reason, shown in the history`,
    });
    if (!reason) return;
    this.service.suspend(p.id, reason);
    this.toast.show($localize`${p.name}:name: is suspended`);
  }

  protected reinstate(): void {
    this.service.reinstate(this.id());
    this.toast.show($localize`The listing is live again`);
  }

  protected decideEdit(approved: boolean): void {
    this.service.decideEdit(this.id(), approved);
    this.toast.show(
      approved
        ? $localize`Edit approved. Guests see it now.`
        : $localize`Edit turned down. The old details stay.`,
    );
  }
}
