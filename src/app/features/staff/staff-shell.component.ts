import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-staff-shell',
  imports: [IconComponent, RouterLink, RouterOutlet],
  template: `
    <header>
      <a routerLink="/staff"
        ><img src="/logo/logo-mark-cream.svg" alt="" width="24" height="24" />BYHConnect staff</a
      >
      <span class="who">{{ session.account()?.name }}</span>
      <button type="button" (click)="signOut()">
        <app-icon name="log-out" [size]="18" />Sign out
      </button>
    </header>
    <main><router-outlet /></main>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.625rem 1.25rem;
      background: var(--byh-bg-dark);
      color: var(--byh-text-inverse-cream);
      font-size: var(--byh-text-md);
    }
    a {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-right: auto;
      font-weight: 700;
      color: var(--byh-text-inverse);
      text-decoration: none;
    }
    button {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 2.5rem;
      padding: 0 0.75rem;
      border: 1px solid rgb(232 236 209 / 0.28);
      border-radius: var(--byh-radius-md);
      background: none;
      cursor: pointer;
    }
    :focus-visible {
      outline-color: var(--byh-bg-app-warm);
    }
    main :focus-visible {
      outline-color: var(--byh-text-info);
    }
    @media (max-width: 40rem) {
      .who {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffShellComponent {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected signOut(): void {
    this.session.signOut();
    void this.router.navigateByUrl('/sign-in');
  }
}
