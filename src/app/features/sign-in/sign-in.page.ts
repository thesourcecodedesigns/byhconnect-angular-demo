import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { DEMO_ACCOUNTS } from '../../core/data/admin-seed';
import { SessionService } from '../../core/services/session.service';
import { LanguageMenuComponent } from '../../shell/language-menu.component';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-sign-in-page',
  imports: [IconComponent, LanguageMenuComponent, MatFormFieldModule, MatInputModule, RouterLink],
  template: `
    <main>
      <div class="photo">
        <img src="/images/photo-courtyard.webp" alt="" />
      </div>
      <section>
        <img
          class="logo"
          src="/logo/logo-mark.svg"
          alt="Book Your Hour"
          i18n-alt
          width="50"
          height="50"
        />
        <app-language-menu class="language" />
        <h1 i18n>Run your property on Book&nbsp;Your&nbsp;Hour</h1>
        <p class="lead" i18n>
          List your place, set your rates or tables, and look after every booking.
        </p>

        <h2 id="accounts" i18n>Choose a demo account</h2>
        <ul aria-labelledby="accounts">
          @for (a of accounts; track a.email) {
            <li>
              <button type="button" (click)="signIn(a.email)">
                <span>
                  <strong>{{ a.name }}</strong>
                  <span>{{ a.summary }}</span>
                </span>
                <app-icon name="arrow-right" />
              </button>
            </li>
          }
        </ul>
        <form (submit)="signInWith(email.value); $event.preventDefault()">
          <mat-form-field>
            <mat-label i18n>Or use another email</mat-label>
            <input matInput #email type="email" autocomplete="username" />
          </mat-form-field>
          <button type="submit" class="btn" i18n>Sign in</button>
        </form>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <p class="links">
          <a class="link" routerLink="/register" i18n>Register your business</a>
          <a class="link" routerLink="/admin/sign-in" i18n>Super admin sign-in</a>
        </p>
        <p class="note" i18n>
          This is a demo with sample data. What you change is saved in this browser only.
        </p>
      </section>
    </main>
  `,
  styleUrl: './sign-in.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly accounts = DEMO_ACCOUNTS;

  protected readonly problem = signal<string | null>(null);

  protected signIn(email: string): void {
    this.problem.set(this.session.signIn(email));
    if (!this.problem()) void this.router.navigateByUrl('/');
  }

  protected signInWith(email: string): void {
    if (email.trim()) this.signIn(email);
    else this.problem.set($localize`Enter your email.`);
  }
}
