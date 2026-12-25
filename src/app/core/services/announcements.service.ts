import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { newId } from '../ids';
import type { Announcement, PropertyKind, Vendor } from '../models';
import { ActivityService } from './activity.service';
import { SessionService } from './session.service';

export type Audience =
  { to: 'all' } | { to: 'kind'; kind: PropertyKind } | { to: 'chosen'; vendorIds: string[] };

export type NewAnnouncement = Pick<Announcement, 'title' | 'text' | 'important'> &
  Partial<Pick<Announcement, 'documentKey'>>;

const KIND_AUDIENCE: Record<PropertyKind, string> = {
  stay: 'Vendors with stays',
  restaurant: 'Vendors with restaurants or cafés',
  hall: 'Vendors with halls',
  cinema: 'Vendors with movie theatres',
  seminar: 'Vendors with seminar halls',
  stadium: 'Vendors with stadiums',
};

/** Notices from Book Your Hour to vendors. The demo shows them in the app and sends no email. */
@Injectable({ providedIn: 'root' })
export class AnnouncementsService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);
  private readonly session = inject(SessionService);

  /** Newest first. */
  readonly all = this.store.select('announcements');

  /** Vendors whose team can sign in and read a notice. */
  readonly reachable = computed(() =>
    this.store
      .select('vendors')()
      .filter((v) => v.status === 'active' || v.status === 'suspended')
      .sort((a, b) => a.businessName.localeCompare(b.businessName)),
  );

  /** Notices for the person signed in, across every business they work for. */
  readonly mine = computed(() => {
    const ids = this.session.myVendorIds();
    return this.all().filter((a) => a.vendorIds.some((id) => ids.has(id)));
  });
  readonly unread = computed(() => {
    const email = this.session.account()?.email;
    return this.mine().filter((a) => !a.readBy.some((r) => r.email === email));
  });

  recipients(audience: Audience): Vendor[] {
    return this.reachable().filter((v) =>
      audience.to === 'all'
        ? true
        : audience.to === 'kind'
          ? v.kinds.includes(audience.kind)
          : audience.vendorIds.includes(v.id),
    );
  }

  /** Returns how many vendors it went to. */
  send(notice: NewAnnouncement, audience: Audience): number {
    const to = this.recipients(audience);
    if (!to.length || !notice.title.trim() || !notice.text.trim()) return 0;
    const announcement: Announcement = {
      ...notice,
      id: newId('n'),
      title: notice.title.trim(),
      text: notice.text.trim(),
      audience:
        audience.to === 'all'
          ? 'All vendors'
          : audience.to === 'kind'
            ? KIND_AUDIENCE[audience.kind]
            : `${to.length} chosen ${to.length === 1 ? 'vendor' : 'vendors'}`,
      vendorIds: to.map((v) => v.id),
      sentAt: new Date().toISOString(),
      sentBy: this.session.account()?.name ?? 'Unknown',
      readBy: [],
    };
    this.store.update('announcements', (list) => [announcement, ...list]);
    this.activity.log(
      'announcements',
      `Sent “${announcement.title}” to ${to.length === 1 ? to[0].businessName : `${to.length} vendors`}`,
      to.length === 1 ? to[0].id : null,
    );
    return to.length;
  }

  /** Takes the notice away from every vendor, including those who have read it. */
  withdraw(id: string): void {
    const a = this.all().find((x) => x.id === id);
    if (!a) return;
    this.store.update('announcements', (list) => list.filter((x) => x.id !== id));
    this.activity.log('announcements', `Withdrew “${a.title}”`);
  }

  /** Vendors where at least one person has read it. */
  readCount(a: Announcement): number {
    return new Set(a.readBy.map((r) => r.vendorId)).size;
  }

  markRead(id: string): void {
    const email = this.session.account()?.email;
    const mine = this.session.myVendorIds();
    if (!email || !this.unread().some((a) => a.id === id)) return;
    const at = new Date().toISOString();
    this.store.update('announcements', (list) =>
      list.map((a) =>
        a.id === id
          ? {
              ...a,
              readBy: [
                ...a.readBy,
                ...a.vendorIds
                  .filter((v) => mine.has(v))
                  .map((vendorId) => ({ email, vendorId, at })),
              ],
            }
          : a,
      ),
    );
  }
}
