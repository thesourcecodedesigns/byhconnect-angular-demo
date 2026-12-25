import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';

import { DOCUMENT_NAMES, expiryText } from '../../core/data/documents';
import { type Feature, FEATURES } from '../../core/data/features';
import { isByHand } from '../../core/data/plans';
import type { VendorDetails } from '../../core/models';
import { ActivityService } from '../../core/services/activity.service';
import { DocumentsService } from '../../core/services/documents.service';
import { FeesService } from '../../core/services/fees.service';
import { type Balance, PayoutsService } from '../../core/services/payouts.service';
import { PlansService } from '../../core/services/plans.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { UsersService } from '../../core/services/users.service';
import { VendorsService } from '../../core/services/vendors.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { VendorFormComponent } from '../../ui/vendor-form.component';
import { ActivityListComponent } from './activity-list.component';
import { KIND_NAMES, VENDOR_STATUS } from './admin-labels';
import { VendorActions } from './vendor-actions';
import { VendorPlanComponent } from './vendor-plan.component';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-vendor-page',
  imports: [
    TermPipe,
    ActivityListComponent,
    DatePipe,
    IconComponent,
    InrPipe,
    MatSlideToggleModule,
    RouterLink,
    StatusTagComponent,
    VendorFormComponent,
    VendorPlanComponent,
  ],
  templateUrl: './vendor.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    addedByHand: $localize`Added by hand`,
    turnedOffByHand: $localize`Turned off by hand`,
    onText: $localize`On`,
    off: $localize`Off`,
    untitled: (type: unknown) => $localize`Untitled ${type}:type:`,
    bookingIs: $localize`booking is`,
    bookingsAre: $localize`bookings are`,
    ownRate: $localize`, own rate`,
  };

  readonly id = input.required<string>();

  protected readonly actions = inject(VendorActions);
  protected readonly session = inject(SessionService);
  protected readonly fees = inject(FeesService);
  private readonly service = inject(VendorsService);
  private readonly plans = inject(PlansService);
  private readonly users = inject(UsersService);
  private readonly payouts = inject(PayoutsService);
  private readonly activity = inject(ActivityService);
  private readonly documents = inject(DocumentsService);
  private readonly toast = inject(ToastService);

  protected readonly labels = VENDOR_STATUS;
  protected readonly features = FEATURES;
  protected readonly editing = signal(false);

  protected readonly vendor = computed(() => this.service.byId(this.id()));
  protected readonly kindText = computed(() =>
    this.vendor()!
      .kinds.map((k) => KIND_NAMES[k])
      .join(', '),
  );
  protected readonly listings = computed(() => this.service.propertiesOf(this.id()));
  protected readonly openBookings = computed(() => this.service.openBookings(this.id()));
  protected readonly joined = computed(() =>
    ['active', 'suspended', 'removed'].includes(this.vendor()?.status ?? ''),
  );
  protected readonly team = computed(() => {
    const ids = new Set(this.listings().map((p) => p.id));
    const email = this.vendor()?.ownerEmail;
    return this.users
      .withPlaces()
      .filter((u) => u.user.email === email || u.places.some((x) => ids.has(x.member.propertyId)));
  });
  protected readonly money = computed(() => {
    const lines = this.payouts.balances().filter((b) => b.vendor.id === this.id());
    const sum = (pick: (l: Balance) => number) => lines.reduce((total, l) => total + pick(l), 0);
    return {
      owed: sum((l) => l.toPay),
      held: sum((l) => l.sums.held.net),
      paid: sum((l) => l.paidOut),
    };
  });
  protected readonly log = computed(() =>
    this.activity
      .all()
      .filter((a) => a.vendorId === this.id())
      .slice(0, 10),
  );

  protected readonly documentNames = DOCUMENT_NAMES;
  protected readonly expiryText = expiryText;
  protected readonly alerts = computed(() =>
    this.documents.alerts().filter((d) => d.property.vendorId === this.id()),
  );
  protected readonly canNotify = computed(() =>
    ['active', 'suspended'].includes(this.vendor()?.status ?? ''),
  );

  protected isOn(f: Feature): boolean {
    return this.service.hasFeature(this.vendor()!, f.id);
  }

  protected byHand(f: Feature): boolean {
    return isByHand(this.vendor()!, this.plans.all(), f.id);
  }

  /** True when the vendor has no property that uses this feature. */
  protected unused(f: Feature): boolean {
    return !!f.kinds && !this.listings().some((p) => f.kinds!.includes(p.kind));
  }

  protected setFeature(f: Feature, on: boolean): void {
    this.service.setFeature(this.id(), f.id, on);
    this.toast.show(
      $localize`${f.name}:name: is ${on ? $localize`on` : $localize`off`}:word: for ${this.vendor()!.businessName}:businessName:`,
    );
  }

  protected save(details: VendorDetails): void {
    this.service.saveDetails(this.id(), details);
    this.editing.set(false);
    this.toast.show($localize`Details saved`);
  }
}
