import { Injectable, computed, inject } from '@angular/core';

import type { Vendor } from '../../core/models';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';

/** The decisions about a vendor, each with its question and its message. */
@Injectable({ providedIn: 'root' })
export class VendorActions {
  private readonly vendors = inject(VendorsService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  /** Staff may be able to see vendors without deciding on them. */
  readonly allowed = computed(() => this.session.can('vendors'));

  approve(v: Vendor): void {
    const problem = v.status === 'declined' ? this.vendors.emailProblem(v.ownerEmail) : null;
    if (problem) {
      this.toast.show(`${problem}, so this registration cannot be approved.`);
      return;
    }
    this.vendors.approve(v.id);
    this.toast.show(`${v.businessName} approved. ${v.ownerName} can sign in now.`);
  }

  async decline(v: Vendor): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Decline ${v.businessName}?`,
      body: 'They cannot sign in. You can still approve them later.',
      action: 'Decline registration',
      danger: true,
      reasonLabel: 'Reason, shown to the owner',
    });
    if (!reason) return;
    this.vendors.decline(v.id, reason);
    this.toast.show(`${v.businessName} declined`);
  }

  async suspend(v: Vendor): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Suspend ${v.businessName}?`,
      body: 'All their live listings go offline. Their team can still sign in to look after open bookings.',
      action: 'Suspend vendor',
      danger: true,
      reasonLabel: 'Reason, shown to the vendor',
    });
    if (!reason) return;
    this.vendors.suspend(v.id, reason);
    this.toast.show(`${v.businessName} is suspended`);
  }

  async remove(v: Vendor): Promise<void> {
    const reason = await this.confirm.ask({
      title: `Remove ${v.businessName}?`,
      body: 'Their listings go offline and their team can no longer sign in. Payment records stay, and you can restore the vendor later.',
      action: 'Remove vendor',
      danger: true,
      reasonLabel: 'Reason, kept in the activity log',
    });
    if (!reason) return;
    const open = this.vendors.remove(v.id, reason);
    this.toast.show(
      open
        ? `${v.businessName} has ${open} open bookings, so it cannot be removed yet.`
        : `${v.businessName} is removed`,
    );
  }

  restore(v: Vendor): void {
    this.vendors.restore(v.id);
    this.toast.show(`${v.businessName} is active again`);
  }
}
