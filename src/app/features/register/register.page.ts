import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { VendorDetails } from '../../core/models';
import { VendorsService } from '../../core/services/vendors.service';
import { LanguageMenuComponent } from '../../shell/language-menu.component';
import { IconComponent } from '../../ui/icon.component';
import { VendorFormComponent } from '../../ui/vendor-form.component';

@Component({
  selector: 'app-register-page',
  imports: [IconComponent, LanguageMenuComponent, RouterLink, VendorFormComponent],
  template: `
    <main class="page page--narrow">
      <img src="/logo/logo-mark.svg" alt="Book Your Hour" i18n-alt width="50" height="50" />
      <app-language-menu />
      @if (sentTo(); as email) {
        <h1 i18n>Registration sent</h1>
        <p class="notice notice--good">
          <app-icon name="circle-check" />
          <span i18n
            >Our team checks every new business. Once yours is approved, sign in with
            <strong>{{ email }}</strong>.</span
          >
        </p>
        <div><a class="btn" routerLink="/sign-in" i18n>Go to sign in</a></div>
      } @else {
        <div class="page-head">
          <div>
            <h1 i18n>Register your business</h1>
            <p i18n>For owners of hotels, homestays, restaurants, cafés, bars and halls.</p>
          </div>
        </div>
        <section class="panel">
          <app-vendor-form action="Send registration" i18n-action (send)="register($event)">
            <a class="btn btn--text" routerLink="/sign-in" i18n>I already have an account</a>
          </app-vendor-form>
        </section>
      }
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly vendors = inject(VendorsService);
  protected readonly sentTo = signal('');

  protected register(details: VendorDetails): void {
    this.vendors.register(details);
    this.sentTo.set(details.ownerEmail);
  }
}
