import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { STEPS, listingQuality, stepTitle } from '../../core/data/listing-quality';
import { isSeated } from '../../core/data/reference.data';
import type { Property, StepId } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { ListingStep } from './listing-step';
import { AmenitiesStepComponent } from './steps/amenities-step.component';
import { BasicStepComponent } from './steps/basic-step.component';
import { DocumentsStepComponent } from './steps/documents-step.component';
import { LocationStepComponent } from './steps/location-step.component';
import { MenuStepComponent } from './steps/menu-step.component';
import { PhotosStepComponent } from './steps/photos-step.component';
import { PoliciesStepComponent } from './steps/policies-step.component';
import { PricingStepComponent } from './steps/pricing-step.component';
import { RoomsStepComponent } from './steps/rooms-step.component';
import { SeatRoomsStepComponent } from './steps/seat-rooms-step.component';
import { SpaceRatesStepComponent } from './steps/space-rates-step.component';
import { TablesStepComponent } from './steps/tables-step.component';
import { TicketPricesStepComponent } from './steps/ticket-prices-step.component';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-listing-page',
  imports: [
    TermPipe,
    AmenitiesStepComponent,
    BasicStepComponent,
    DatePipe,
    DocumentsStepComponent,
    IconComponent,
    LocationStepComponent,
    MenuStepComponent,
    PhotosStepComponent,
    PoliciesStepComponent,
    PricingStepComponent,
    RoomsStepComponent,
    RouterLink,
    SeatRoomsStepComponent,
    SpaceRatesStepComponent,
    StatusTagComponent,
    TablesStepComponent,
    TicketPricesStepComponent,
  ],
  templateUrl: './listing.page.html',
  styleUrl: './listing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListingPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    newText: (type: unknown) => $localize`New ${type}:type:`,
    saveDraft: $localize`Save draft`,
    save: $localize`Save`,
    required: $localize`Required`,
    addsPoints: (points: unknown) => $localize`Adds ${points}:points: points`,
  };

  readonly id = input.required<string>();
  readonly step = input.required<string>();

  private readonly service = inject(PropertiesService);
  private readonly session = inject(SessionService);
  private readonly views = inject(BookingViewService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly form = viewChild(ListingStep);
  private readonly stepBar = viewChild<ElementRef<HTMLElement>>('stepBar');

  protected readonly steps = STEPS;
  protected readonly stepTitle = stepTitle;
  protected readonly saved = computed(() => this.service.byId(this.id())!);
  protected readonly seated = computed(() => isSeated(this.saved().kind));
  /** Shows the partner their own unapproved edits instead of what guests see. */
  protected readonly property = computed<Property>(() => {
    const p = this.saved();
    if (!p.pendingEdit) return p;
    const { submittedAt: _submittedAt, ...edit } = p.pendingEdit;
    return { ...p, ...edit };
  });
  protected readonly current = computed<StepId>(
    () => STEPS.find((s) => s.id === this.step())?.id ?? 'basic',
  );
  protected readonly index = computed(() => STEPS.findIndex((s) => s.id === this.current()));
  protected readonly next = computed<StepId | null>(() => STEPS[this.index() + 1]?.id ?? null);
  protected readonly title = computed(() => stepTitle(this.current(), this.saved().kind));
  protected readonly quality = computed(() =>
    listingQuality(
      this.property(),
      this.views.unitCount(this.id()),
      this.views.unpriced(this.id()),
    ),
  );
  protected readonly comments = computed(() =>
    this.saved().comments.filter((c) => c.step === this.current()),
  );
  /** The site this step was filled in from, until the partner saves the step. */
  protected readonly toCheck = computed(() => {
    const { importedFrom, savedSteps } = this.saved();
    const step = this.current();
    return importedFrom?.steps.includes(step) && !savedSteps.includes(step)
      ? importedFrom.siteName
      : null;
  });
  protected readonly locked = computed(() => this.saved().status === 'in-review');
  protected readonly suspended = computed(() => this.session.vendor()?.status !== 'active');
  protected readonly isDraft = computed(() =>
    ['draft', 'changes-requested'].includes(this.saved().status),
  );

  constructor() {
    // Keeps the open step visible when the bar is wider than the screen.
    afterRenderEffect(() => {
      const bar = this.stepBar()?.nativeElement;
      const item = bar?.children[this.index()] as HTMLElement | undefined;
      if (bar && item) bar.scrollLeft = item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
    });
  }

  protected readonly pendingText = computed(() => {
    const edit = this.saved().pendingEdit;
    const parts = [
      edit?.name && $localize`name`,
      edit?.location && $localize`address`,
      edit?.photos && $localize`photos`,
    ].filter(Boolean);
    return parts.join(', ');
  });

  protected isDone(step: StepId): boolean {
    return (
      this.saved().savedSteps.includes(step) &&
      !this.quality().missing.some((m) => m.step === step && m.required)
    );
  }

  protected hasComment(step: StepId): boolean {
    return this.saved().comments.some((c) => c.step === step);
  }

  /** Saves the open step, then moves on. Stays here when something is not valid. */
  protected saveAndGo(step: StepId | null): void {
    if (!this.save()) return;
    if (step) void this.router.navigate(['/properties', this.id(), 'listing', step]);
  }

  protected submit(): void {
    if (this.suspended() || !this.save()) return;
    if (!this.quality().canSubmit) {
      this.toast.show($localize`Finish the required items first`);
      return;
    }
    this.service.submit(this.id());
    void this.router.navigateByUrl('/today');
    this.toast.show($localize`Sent for review. You will see the answer on Today.`);
  }

  protected async withdraw(): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Take the listing back?`,
      body: $localize`It leaves the review queue. Send it again when you finish editing.`,
      action: $localize`Take back and edit`,
      keep: $localize`Leave it in review`,
    });
    if (ok) this.service.withdraw(this.id());
  }

  private save(): boolean {
    if (this.locked()) return true;
    const patch = this.form()?.collect();
    if (!patch) {
      this.toast.show($localize`Check the highlighted fields before you continue`);
      return false;
    }
    const inReview = this.service.saveStep(this.id(), this.current(), patch);
    if (inReview)
      this.toast.show(
        $localize`Sent for review. Guests see the old details until our team approves the change.`,
      );
    else this.toast.show(this.isDraft() ? $localize`Draft saved` : $localize`Saved`);
    return true;
  }
}
