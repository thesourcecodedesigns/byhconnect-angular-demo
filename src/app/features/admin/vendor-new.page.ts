import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import type { VendorDetails } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { VendorFormComponent } from '../../ui/vendor-form.component';

@Component({
  selector: 'app-vendor-new-page',
  imports: [RouterLink, VendorFormComponent],
  template: `
    <div class="page page--narrow">
      <div class="page-head">
        <div>
          <a class="link small" routerLink="/admin/vendors">All vendors</a>
          <h1>Add a vendor</h1>
          <p>The owner can sign in at once, without waiting for approval.</p>
        </div>
      </div>
      <section class="panel">
        <app-vendor-form action="Add vendor" (send)="add($event)" />
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorNewPage {
  private readonly vendors = inject(VendorsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected add(details: VendorDetails): void {
    const id = this.vendors.add(details);
    void this.router.navigate(['/admin/vendors', id]);
    this.toast.show(`${details.businessName} added. The demo does not send emails.`);
  }
}
