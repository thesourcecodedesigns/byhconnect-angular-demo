import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { isSeated } from '../../core/data/reference.data';
import { addDays, today } from '../../core/dates';
import type { Promotion } from '../../core/models';
import { BookingViewService } from '../../core/services/booking-view.service';
import { EventsService } from '../../core/services/events.service';
import { EngagementService } from '../../core/services/engagement.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { TermPipe } from '../../ui/term.pipe';

@Component({
  selector: 'app-promotions-page',
  imports: [
    TermPipe,
    DatePipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  templateUrl: './promotions.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromotionsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    booking: $localize`booking`,
    bookings: $localize`bookings`,
    resume: $localize`Resume`,
    pause: $localize`Pause`,
    deleteText: (name: unknown) => $localize`Delete ${name}:name:`,
  };

  protected readonly session = inject(SessionService);
  protected readonly service = inject(EngagementService);
  private readonly views = inject(BookingViewService);
  private readonly events = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly day = today();
  protected readonly creating = signal(false);
  protected readonly kinds: Promotion['kind'][] = ['Discount', 'Special rate', 'Seasonal campaign'];

  protected readonly form = new FormGroup(
    {
      name: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(40)],
      }),
      kind: new FormControl<Promotion['kind']>('Discount', { nonNullable: true }),
      percent: new FormControl(10, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(5), Validators.max(70)],
      }),
      from: new FormControl(this.day, { nonNullable: true, validators: Validators.required }),
      to: new FormControl(addDays(this.day, 30), {
        nonNullable: true,
        validators: Validators.required,
      }),
    },
    { validators: (g) => (g.value.to < g.value.from ? { order: true } : null) },
  );

  /** What a typical price becomes, so the partner sees the cost before saving. */
  protected readonly example = computed(() => {
    const p = this.session.property();
    if (p?.kind === 'hall')
      return Math.max(0, ...Object.values(this.views.current()?.dayRates ?? {}));
    if (isSeated(p?.kind))
      return Math.max(0, ...this.events.maps().flatMap((m) => Object.values(m.prices ?? {})));
    return p?.kind === 'stay' ? (p.roomTypes[0]?.basePrice ?? 0) : (p?.dining.pricePerPerson ?? 0);
  });

  protected readonly rule = computed(() =>
    this.session.property()?.kind === 'restaurant'
      ? $localize`Guests who book a table for a date in this period get the discount on their food bill.`
      : $localize`It comes off the price before tax, for visits that start in this period. When two offers run on the same day, guests get the larger one.`,
  );

  protected state(p: Promotion): { label: string; tone: string } {
    if (p.to < this.day) return { label: $localize`Ended`, tone: '' };
    if (p.paused) return { label: $localize`Paused`, tone: 'tag--wait' };
    if (p.from > this.day) return { label: $localize`Scheduled`, tone: 'tag--info' };
    return { label: $localize`Running`, tone: 'tag--good' };
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.service.addPromotion({ ...value, name: value.name.trim() });
    this.form.reset();
    this.creating.set(false);
    this.toast.show($localize`${value.name.trim()}:name: created`);
  }

  protected toggle(p: Promotion): void {
    this.service.togglePromotion(p.id);
    this.toast.show(
      p.paused ? $localize`${p.name}:name: is running again` : $localize`${p.name}:name: paused`,
    );
  }

  protected async remove(p: Promotion): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete “${p.name}:name:”?`,
      body: $localize`Bookings already made with it keep their price.`,
      action: $localize`Delete promotion`,
      danger: true,
    });
    if (!ok) return;
    this.service.removePromotion(p.id);
    this.toast.show($localize`${p.name}:name: deleted`);
  }
}
