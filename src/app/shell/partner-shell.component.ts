import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import type { FeatureId } from '../core/models';
import { AnnouncementsService } from '../core/services/announcements.service';
import { BookingsService } from '../core/services/bookings.service';
import { EngagementService } from '../core/services/engagement.service';
import { GuestChangesService } from '../core/services/guest-changes.service';
import { SessionService } from '../core/services/session.service';
import { IconComponent } from '../ui/icon.component';
import { AppShellComponent } from './app-shell.component';
import { NAV_GROUPS, canOpen } from './nav-items';
import { TermPipe } from '../ui/term.pipe';

@Component({
  selector: 'app-partner-shell',
  imports: [
    TermPipe,
    AppShellComponent,
    IconComponent,
    MatMenuModule,
    MatTooltipModule,
    RouterLink,
    RouterOutlet,
  ],
  templateUrl: './partner-shell.component.html',
  styleUrl: './partner-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartnerShellComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    newProperty: $localize`New property`,
    noPropertyYet: $localize`No property yet`,
    untitled: (type: unknown) => $localize`Untitled ${type}:type:`,
    draft: $localize`draft`,
    notLive: $localize`not live`,
  };

  protected readonly session = inject(SessionService);
  private readonly bookings = inject(BookingsService);
  private readonly engagement = inject(EngagementService);
  private readonly announcements = inject(AnnouncementsService);
  private readonly router = inject(Router);

  private readonly hasFeature = (id: FeatureId) => this.session.hasFeature(id);

  private readonly changes = inject(GuestChangesService);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly groups = computed(() =>
    NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((i) =>
        canOpen(i, this.session.property(), this.session.canManage(), this.hasFeature),
      ),
    })).filter((g) => g.items.length),
  );
  protected readonly badges = computed<Record<string, number>>(() => ({
    '/messages': this.engagement.unread(),
    '/bookings': this.bookings.awaiting().length + this.changes.waiting().length,
    '/notices': this.announcements.unread().length,
  }));

  constructor() {
    // A page may not apply to the property just opened, such as rates for a restaurant.
    effect(() => {
      // Signing out has its own way out.
      if (!this.session.account()) return;
      const [url] = this.url().split('?');
      const property = this.session.property();
      const canManage = this.session.canManage();
      const items = NAV_GROUPS.flatMap((g) => g.items).filter(
        (i) => url === i.path || url.startsWith(`${i.path}/`),
      );
      if (items.length && !items.some((i) => canOpen(i, property, canManage, this.hasFeature)))
        untracked(() => void this.router.navigateByUrl('/today'));
    });
  }

  protected openProperty(id: string): void {
    if (id === this.session.property()?.id) return;
    this.session.openProperty(id);
    // Detail pages belong to the previous property.
    if (/^\/(bookings|events|properties)\/./.test(this.url()))
      void this.router.navigateByUrl('/today');
  }
}
