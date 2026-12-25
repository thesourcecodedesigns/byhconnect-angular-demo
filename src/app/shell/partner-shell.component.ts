import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { MockStore } from '../core/data/mock-store';
import type { FeatureId } from '../core/models';
import { AnnouncementsService } from '../core/services/announcements.service';
import { BookingsService } from '../core/services/bookings.service';
import { EngagementService } from '../core/services/engagement.service';
import { SessionService } from '../core/services/session.service';
import { ToastService } from '../core/services/toast.service';
import { ConfirmService } from '../ui/confirm.service';
import { IconComponent } from '../ui/icon.component';
import { NAV_GROUPS, canOpen } from './nav-items';

@Component({
  selector: 'app-partner-shell',
  imports: [
    IconComponent,
    MatMenuModule,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './partner-shell.component.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartnerShellComponent {
  protected readonly session = inject(SessionService);
  private readonly bookings = inject(BookingsService);
  private readonly engagement = inject(EngagementService);
  private readonly announcements = inject(AnnouncementsService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  private readonly hasFeature = (id: FeatureId) => this.session.hasFeature(id);

  protected readonly moreOpen = signal(false);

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
  protected readonly primary = computed(() =>
    this.groups().flatMap((g) => g.items.filter((i) => i.primary)),
  );
  protected readonly badges = computed<Record<string, number>>(() => ({
    '/messages': this.engagement.unread(),
    '/bookings': this.bookings.awaiting().length,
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
      const item = NAV_GROUPS.flatMap((g) => g.items).find(
        (i) => url === i.path || url.startsWith(`${i.path}/`),
      );
      if (item && !canOpen(item, property, canManage, this.hasFeature))
        untracked(() => void this.router.navigateByUrl('/today'));
    });
    effect(() => {
      this.url();
      this.moreOpen.set(false);
    });
  }

  protected openProperty(id: string): void {
    if (id === this.session.property()?.id) return;
    this.session.openProperty(id);
    // Detail pages belong to the previous property.
    if (/^\/(bookings|events|properties)\/./.test(this.url()))
      void this.router.navigateByUrl('/today');
  }

  protected async reset(): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Reset the demo data?',
      body: 'Everything you added or changed in this browser is replaced with the original sample data.',
      action: 'Reset data',
      keep: 'Keep my changes',
      danger: true,
    });
    if (!ok) return;
    this.store.reset();
    await this.router.navigateByUrl('/today');
    this.toast.show('Demo data reset');
  }

  protected signOut(): void {
    this.session.signOut();
    void this.router.navigateByUrl('/sign-in');
  }
}
