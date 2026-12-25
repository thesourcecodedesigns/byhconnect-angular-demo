import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { CANCELLATION_POLICIES } from '../../core/data/reference.data';
import { today } from '../../core/dates';
import { PropertiesService } from '../../core/services/properties.service';
import { RatesService } from '../../core/services/rates.service';
import { IconComponent } from '../../ui/icon.component';
import { InrPipe } from '../../ui/inr.pipe';
import { ClockPipe } from '../../ui/time.pipe';

/** The listing as guests see it, at phone size. */
@Component({
  selector: 'app-preview-page',
  imports: [
    ClockPipe,
    DatePipe,
    DecimalPipe,
    IconComponent,
    InrPipe,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  templateUrl: './preview.page.html',
  styleUrl: './preview.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewPage {
  readonly id = input.required<string>();
  private readonly properties = inject(PropertiesService);
  private readonly rates = inject(RatesService);

  protected readonly day = today();
  protected readonly date = signal(this.day);
  protected readonly property = computed(() => this.properties.byId(this.id())!);
  protected readonly rooms = computed(() =>
    this.property().roomTypes.map((r) => ({ ...r, night: this.rates.night(r, this.date()) })),
  );
  protected readonly policy = computed(() => {
    const p = this.property();
    const policy = CANCELLATION_POLICIES.find((c) => c.id === p.policies.cancellation)!;
    return p.kind === 'stay' ? policy.stay : policy.restaurant;
  });
  protected readonly menu = computed(() => {
    const sections = new Map<string, ReturnType<typeof this.property>['menu']>();
    for (const m of this.property().menu)
      sections.set(m.section, [...(sections.get(m.section) ?? []), m]);
    return [...sections].map(([name, items]) => ({ name, items }));
  });
}
