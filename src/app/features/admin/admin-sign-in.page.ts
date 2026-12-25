import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { DEMO_ADMIN } from '../../core/data/admin-seed';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-admin-sign-in-page',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, ReactiveFormsModule, RouterLink],
  template: `
    <main>
      <section class="panel">
        <img src="/logo/logo-mark.svg" alt="Book Your Hour" width="50" height="50" />
        <div>
          <h1>Super admin sign-in</h1>
          <p class="muted">Manage vendors, users and payments across Book Your Hour.</p>
        </div>
        <form class="stack" style="gap: 1rem" [formGroup]="form" (ngSubmit)="signIn()">
          <mat-form-field>
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="username" />
            <mat-error>Enter your email</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Password</mat-label>
            <input
              matInput
              type="password"
              formControlName="password"
              autocomplete="current-password"
            />
            <mat-error>Enter your password</mat-error>
          </mat-form-field>
          @if (problem()) {
            <p class="notice notice--bad" role="alert">
              <app-icon name="circle-alert" /><span>{{ problem() }}</span>
            </p>
          }
          <button type="submit" class="btn">Sign in</button>
        </form>
        <div class="notice">
          <app-icon name="info" />
          <div>
            <p>Demo login: {{ demo.email }}, password {{ demo.password }}</p>
            <button type="button" class="link" (click)="form.setValue(demo)">Fill it in</button>
          </div>
        </div>
        <a class="link small" routerLink="/sign-in">Partner and staff sign-in</a>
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
