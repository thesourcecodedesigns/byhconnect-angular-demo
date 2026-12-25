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
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    night: $localize`night`,
    nights: $localize`nights`,
    onText: (name: unknown) => $localize`on ${name}:name:`,
    askedForInOur: (guestName: unknown) =>
      $localize`asked for in our app by ${guestName}:guestName:`,
    bookedInOurApp: (guestName: unknown) => $localize`booked in our app by ${guestName}:guestName:`,
    lastRead: (date: unknown) => $localize`Last read ${date}:date:`,
    notReadYet: $localize`Not read yet`,
  };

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
          return {
            ...l,
            nights: $localize`${nights}:nights: ${nights === 1 ? $localize`night` : $localize`nights`}:word: taken there`,
          };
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
        ? $localize`Address copied`
        : $localize`Could not copy. Select the address and copy it yourself.`,
    );
  }

  protected add(roomTypeId: string, name: string, url: string): void {
    if (!/^https:\/\/\S+\.\S+/.test(url.trim()) || !name.trim()) {
      this.toast.show(
        $localize`Enter the site’s name and a calendar address that starts with https://`,
      );
      return;
    }
    this.service.add(roomTypeId, name.trim(), url.trim());
    this.adding.set(null);
    this.toast.show($localize`${name.trim()}:name: calendar added`);
  }

  protected sync(id: string): void {
    const text = {
      new: $localize`Demo reading finished. One night is taken on the other site.`,
      cleared: $localize`Demo reading finished. The other site has given up the nights sold twice.`,
      same: $localize`Demo reading finished. Nothing new.`,
    };
    this.toast.show(text[this.service.sync(id)]);
  }

  protected async remove(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Remove the ${name}:name: calendar?`,
      body: $localize`Dates it blocked open up again, so check your rates calendar afterwards.`,
      action: $localize`Remove calendar`,
      danger: true,
    });
    if (!ok) return;
    this.service.remove(id);
    this.toast.show($localize`${name}:name: calendar removed`);
  }
}
