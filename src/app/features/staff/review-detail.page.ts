import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { DOCUMENT_NAMES, expiryText } from '../../core/data/documents';
import { standsOf, tiersOf } from '../../core/data/event-rules';
import { allUnits } from '../../core/data/layout-checks';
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
import { LayoutViewComponent } from '../../layout-view/layout-view.component';
import { StadiumMapComponent } from '../../layout-view/stadium-map.component';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { MapPinComponent } from '../../ui/map-pin.component';
import { mask } from '../../ui/mask';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ClockPipe } from '../../ui/time.pipe';

@Component({
  selector: 'app-review-detail-page',
  imports: [
    ClockPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    LayoutViewComponent,
    StadiumMapComponent,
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
      title: `Approve ${p.name}?`,
      body: `Guests can find and book it at once.${notes ? ' Your comments are not sent.' : ''}`,
      action: 'Approve and go live',
    });
    if (!ok) return;
    if (this.view() && !this.view()!.versions.length) this.views.publish(p.id);
    if (this.seated()) this.events.publishNew(p.id);
    this.service.approve(p.id);
    this.comments.set({});
    this.toast.show(`${p.name} is live`);
  }

  protected requestChanges(): void {
    const p = this.property()!;
    this.service.requestChanges(p.id, this.commentList());
    this.comments.set({});
    this.toast.show(`Comments sent. ${p.name} is back with the partner.`);
  }

  protected async suspend(): Promise<void> {
    const p = this.property()!;
    const reason = await this.confirm.ask({
      title: `Suspend ${p.name}?`,
      body: 'Guests can no longer find it. Existing bookings still stand.',
      action: 'Suspend listing',
      danger: true,
      reasonLabel: 'Reason, shown in the history',
    });
    if (!reason) return;
    this.service.suspend(p.id, reason);
    this.toast.show(`${p.name} is suspended`);
  }

  protected reinstate(): void {
    this.service.reinstate(this.id());
    this.toast.show('The listing is live again');
  }

  protected decideEdit(approved: boolean): void {
    this.service.decideEdit(this.id(), approved);
    this.toast.show(
      approved ? 'Edit approved. Guests see it now.' : 'Edit turned down. The old details stay.',
    );
  }
}
