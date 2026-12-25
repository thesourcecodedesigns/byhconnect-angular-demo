import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import type { VendorDetails } from '../../core/models';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { VendorFormComponent } from '../../ui/vendor-form.component';

@Component({
  selector: 'app-vendor-new-page',
  imports: [VendorFormComponent],
  template: `
    <div class="page page--narrow">
      <div class="page-head">
        <div>
          <h1 i18n>Add a vendor</h1>
          <p i18n>The owner can sign in at once, without waiting for approval.</p>
        </div>
      </div>
      <section class="panel">
        <app-vendor-form action="Add vendor" i18n-action (send)="add($event)" />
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
    this.toast.show(
      $localize`${details.businessName}:businessName: added. The demo does not send emails.`,
    );
  }
}
