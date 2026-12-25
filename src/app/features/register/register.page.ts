import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { VendorDetails } from '../../core/models';
import { VendorsService } from '../../core/services/vendors.service';
import { IconComponent } from '../../ui/icon.component';
import { VendorFormComponent } from '../../ui/vendor-form.component';

@Component({
  selector: 'app-register-page',
  imports: [IconComponent, RouterLink, VendorFormComponent],
  template: `
    <main class="page page--narrow">
      <img src="/logo/logo-mark.svg" alt="Book Your Hour" width="50" height="50" />
      @if (sentTo(); as email) {
        <h1>Registration sent</h1>
        <p class="notice notice--good">
          <app-icon name="circle-check" />
          <span
            >Our team checks every new business. Once yours is approved, sign in with
            <strong>{{ email }}</strong>.</span
          >
        </p>
        <div><a class="btn" routerLink="/sign-in">Go to sign in</a></div>
      } @else {
        <div class="page-head">
          <div>
            <h1>Register your business</h1>
            <p>For owners of hotels, homestays, restaurants, cafés, bars and halls.</p>
          </div>
        </div>
        <section class="panel">
          <app-vendor-form action="Send registration" (send)="register($event)">
            <a class="btn btn--text" routerLink="/sign-in">I already have an account</a>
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
