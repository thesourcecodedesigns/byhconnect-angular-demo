import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { DEMO_ADMIN } from '../../core/data/admin-seed';
import { SessionService } from '../../core/services/session.service';
import { LanguageMenuComponent } from '../../shell/language-menu.component';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-admin-sign-in-page',
  imports: [
    IconComponent,
    LanguageMenuComponent,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  template: `
    <main>
      <section class="panel">
        <img src="/logo/logo-mark.svg" alt="Book Your Hour" i18n-alt width="50" height="50" />
        <div>
          <h1 i18n>Super admin sign-in</h1>
          <p class="muted" i18n>Manage vendors, users and payments across Book Your Hour.</p>
        </div>
        <form class="stack" style="gap: 1rem" [formGroup]="form" (ngSubmit)="signIn()">
          <mat-form-field>
            <mat-label i18n>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="username" />
            <mat-error i18n>Enter your email</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Password</mat-label>
            <input
              matInput
              type="password"
              formControlName="password"
              autocomplete="current-password"
            />
            <mat-error i18n>Enter your password</mat-error>
          </mat-form-field>
          @if (problem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ problem() }}</span>
            </p>
          }
          <button type="submit" class="btn" i18n>Sign in</button>
        </form>
        <div class="notice">
          <app-icon name="info" />
          <div>
            <p i18n>Demo login: {{ demo.email }}, password {{ demo.password }}</p>
            <button type="button" class="link" (click)="form.setValue(demo)" i18n>
              Fill it in
            </button>
          </div>
        </div>
        <app-language-menu />
        <a class="link small" routerLink="/sign-in" i18n>Partner and staff sign-in</a>
      </section>
    </main>
  `,
  styles: `
    main {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.25rem;
      background: var(--byh-bg-app-warm);
    }
    section {
      width: 100%;
      max-width: 27rem;
    }
    .notice {
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSignInPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly demo = DEMO_ADMIN;
  protected readonly problem = signal<string | null>(null);
  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  protected signIn(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.problem.set(this.session.signInAdmin(email, password));
    if (!this.problem()) void this.router.navigateByUrl('/admin');
  }
}
