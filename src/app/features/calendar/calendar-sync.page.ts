import { DatePipe } from '@angular/common';
import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { daysBetween, today } from '../../core/dates';
import { CalendarSyncService } from '../../core/services/calendar-sync.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-calendar-sync-page',
  imports: [DatePipe, IconComponent, MatFormFieldModule, MatInputModule, RouterLink],
  templateUrl: './calendar-sync.page.html',
  styles: `
    .hint {
      padding: 0 1.25rem 1.25rem;
    }
  `,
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
      links: this.service
        .links()
        .filter((l) => l.roomTypeId === r.id)
        .map((l) => {
          const nights = l.busy
            .filter((s) => s.to > today())
            .reduce((sum, s) => sum + daysBetween(s.from, s.to), 0);
          return { ...l, nights: `${nights} ${nights === 1 ? 'night' : 'nights'} taken there` };
        }),
    })),
  );
  protected readonly anySingle = computed(() => this.rooms().some((r) => r.single));
  protected readonly clashes = computed(() =>
    this.service.clashes().map((c) => ({
      ...c,
      room: this.rooms().find((r) => r.id === c.roomTypeId)?.name,
      nights: daysBetween(c.from, c.to),
    })),
  );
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
    const text = {
      new: 'Demo reading finished. One night is taken on the other site.',
      cleared: 'Demo reading finished. The other site has given up the nights sold twice.',
      same: 'Demo reading finished. Nothing new.',
    };
    this.toast.show(text[this.service.sync(id)]);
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
