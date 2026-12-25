import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ActivityService } from '../../core/services/activity.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { UsersService } from '../../core/services/users.service';
import { ActivityListComponent } from './activity-list.component';

@Component({
  selector: 'app-account-page',
  imports: [ActivityListComponent, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>My account</h1>
          <p>{{ session.account()?.email }}</p>
        </div>
      </div>
      <div class="cols-main">
        <section class="panel panel--flush">
          <div class="panel-head">
            <div>
              <h2 i18n>Sign-in history</h2>
              <p class="small muted" i18n>
                A sign-in you do not recognise means someone else may know your password.
              </p>
            </div>
          </div>
          <app-activity-list [entries]="signIns()" />
        </section>
        <form class="panel" [formGroup]="form" (ngSubmit)="save()">
          <h2 i18n>Your details</h2>
          <mat-form-field>
            <mat-label i18n>Name</mat-label>
            <input matInput formControlName="name" maxlength="80" autocomplete="name" />
            <mat-error i18n>Enter your name</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label i18n>Mobile</mat-label>
            <input matInput type="tel" formControlName="mobile" maxlength="16" autocomplete="tel" />
            <mat-error i18n>Enter a mobile number of 10 digits or more</mat-error>
          </mat-form-field>
          <div><button type="submit" class="btn" i18n>Save</button></div>
          <p class="small muted" i18n>The demo password cannot be changed.</p>
        </form>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  protected readonly session = inject(SessionService);
  private readonly activity = inject(ActivityService);
  private readonly users = inject(UsersService);
  private readonly toast = inject(ToastService);

  protected readonly signIns = computed(() =>
    this.activity
      .all()
      .filter((a) => a.type === 'sign-in' && a.email === this.session.account()?.email)
      .slice(0, 30),
  );

  protected readonly form = new FormGroup({
    name: new FormControl(this.session.account()?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    mobile: new FormControl(this.session.account()?.mobile ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\+?(\s?\d){10,14}$/)],
    }),
  });

  protected save(): void {
    const user = this.session.account();
    if (!user || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, mobile } = this.form.getRawValue();
    this.users.saveContact(user, name.trim(), mobile.trim());
    this.toast.show($localize`Details saved`);
  }
}
