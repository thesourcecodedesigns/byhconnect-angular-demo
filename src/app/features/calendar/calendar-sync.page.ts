import { DatePipe } from '@angular/common';
import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { CalendarSyncService } from '../../core/services/calendar-sync.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-calendar-sync-page',
  imports: [DatePipe, IconComponent, MatFormFieldModule, MatInputModule],
  templateUrl: './calendar-sync.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarSyncPage {
  protected readonly session = inject(SessionService);
  private readonly service = inject(CalendarSyncService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly clipboard = inject(Clipboard);

  /** iCal carries blocked dates only, so it suits room types with a single unit. */
  protected readonly rooms = computed(() =>
    (this.session.property()?.roomTypes ?? []).map((r) => ({
      ...r,
      single: r.units === 1,
      exportUrl: `https://api.bookyourhour.example/ical/${r.id}.ics`,
      links: this.service.links().filter((l) => l.roomTypeId === r.id),
    })),
  );
  protected readonly anySingle = computed(() => this.rooms().some((r) => r.single));
  protected readonly adding = signal<string | null>(null);

  protected copy(url: string): void {
    this.toast.show(
      this.clipboard.copy(url)
        ? 'Address copied'
        : 'Could not copy. Select the address and copy it yourself.',
    );
  }

  protected add(roomTypeId: string, name: string, url: string): void {
    if (!/^https:\/\/\S+\.\S+/.test(url.trim()) || !name.trim()) {
      this.toast.show('Enter the site’s name and a calendar address that starts with https://');
      return;
    }
    this.service.add(roomTypeId, name.trim(), url.trim());
    this.adding.set(null);
    this.toast.show(`${name.trim()} calendar added`);
  }

  protected sync(id: string): void {
    this.service.sync(id);
    this.toast.show('Demo sync finished. No new blocked dates.');
  }

  protected async remove(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Remove the ${name} calendar?`,
      body: 'Dates it blocked open up again, so check your rates calendar afterwards.',
      action: 'Remove calendar',
      danger: true,
    });
    if (!ok) return;
    this.service.remove(id);
    this.toast.show(`${name} calendar removed`);
  }
}
