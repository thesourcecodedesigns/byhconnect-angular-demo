import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  type TemplateRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';

import { MockStore } from '../core/data/mock-store';
import { type ColourMode, DisplayService } from '../core/services/display.service';
import { SessionService } from '../core/services/session.service';
import { ToastService } from '../core/services/toast.service';
import { ConfirmService } from '../ui/confirm.service';
import { IconComponent } from '../ui/icon.component';
import type { IconName } from '../ui/icons';
import { BreadcrumbsComponent } from './breadcrumbs.component';
import { BreadcrumbsService, type Crumb } from './breadcrumbs.service';
import { LanguageMenuComponent } from './language-menu.component';

export interface ShellLink {
  path: string;
  label: string;
  icon: IconName;
  /** Shown in the bottom bar on phones. */
  primary?: boolean;
}

export interface ShellGroup {
  label: string;
  items: ShellLink[];
}

const MODES: { id: ColourMode; label: string; icon: IconName }[] = [
  { id: 'light', label: $localize`Light`, icon: 'sun' },
  { id: 'dark', label: $localize`Dark`, icon: 'moon' },
  { id: 'device', label: $localize`Same as this device`, icon: 'monitor' },
];

/** The sidebar, top bar and phone menu around every signed-in page. */
@Component({
  selector: 'app-shell',
  imports: [
    BreadcrumbsComponent,
    IconComponent,
    LanguageMenuComponent,
    MatMenuModule,
    MatTooltipModule,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './app-shell.component.html',
  styleUrls: ['./shell.scss', './shell-wide.scss'],
  host: { '[class.slim]': 'display.slim()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    waiting: (count: unknown) => $localize`${count}:count: waiting`,
    expandTheMenu: $localize`Expand the menu`,
    collapseTheMenu: $localize`Collapse the menu`,
  };

  /** The pages this person can open. The first one is the home page. */
  readonly groups = input.required<ShellGroup[]>();
  /** How many things wait on a page, by path. */
  readonly badges = input.required<Record<string, number>>();
  /** What the menu is about: a property switcher or a role. Gets `slim` when only icons fit. */
  readonly context = input.required<TemplateRef<{ slim: boolean }>>();

  protected readonly session = inject(SessionService);
  protected readonly display = inject(DisplayService);
  private readonly store = inject(MockStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly modes = MODES;
  protected readonly modeIcon = computed(
    () => MODES.find((m) => m.id === this.display.mode())!.icon,
  );
  protected readonly moreOpen = signal(false);

  private readonly links = computed(() => this.groups().flatMap((g) => g.items));
  protected readonly home = computed(() => this.links()[0]);
  protected readonly primary = computed(() => this.links().filter((i) => i.primary));
  protected readonly moreWaiting = computed(() =>
    this.links().some((i) => !i.primary && this.badges()[i.path]),
  );
  protected readonly trail = inject(BreadcrumbsService).trail(() =>
    this.links().map((i): Crumb => ({ label: i.label, link: i.path })),
  );
  protected readonly initials = computed(() =>
    (this.session.account()?.name ?? '')
      .split(/\s+/)
      .map((word) => word.charAt(0))
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.moreOpen.set(false));
  }

  protected async reset(): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Reset the demo data?`,
      body: $localize`Everything added or changed in this browser is replaced with the original sample data.`,
      action: $localize`Reset data`,
      keep: $localize`Keep my changes`,
      danger: true,
    });
    if (!ok) return;
    this.store.reset();
    await this.router.navigateByUrl('/');
    this.toast.show($localize`Demo data reset`);
  }

  protected signOut(): void {
    const page = this.session.isAdmin() ? '/admin/sign-in' : '/sign-in';
    this.session.signOut();
    void this.router.navigateByUrl(page);
  }
}
