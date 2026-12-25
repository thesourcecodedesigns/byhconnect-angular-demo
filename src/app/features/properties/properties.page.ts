import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { listingQuality } from '../../core/data/listing-quality';
import { ROLE_LABELS } from '../../core/data/reference.data';
import { BookingViewService } from '../../core/services/booking-view.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { StatusTagComponent } from '../../ui/status-tag.component';

@Component({
  selector: 'app-properties-page',
  imports: [IconComponent, RouterLink, StatusTagComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Properties</h1>
          <p>Every place you own or work at.</p>
        </div>
        @if (session.vendorForNew()) {
          <a class="btn btn--accent" routerLink="/properties/new"
            ><app-icon name="plus" />Add a property</a
          >
        }
      </div>
      <section class="panel panel--flush">
        <ul class="list">
          @for (p of rows(); track p.id) {
            <li>
              @if (p.cover) {
                <img class="thumb" [src]="p.cover" alt="" />
              } @else {
                <span class="thumb"></span>
              }
              <div class="grow">
                <button type="button" class="link" (click)="open(p.id)">{{ p.name }}</button>
                <p class="small muted">
                  {{ p.type }}{{ p.city ? ', ' + p.city : '' }}. {{ p.role }}. Listing quality
                  {{ p.score }} of 100.
                </p>
              </div>
              <app-status-tag [status]="p.status" />
              @if (p.canEdit) {
                <div class="row">
                  <a
                    class="btn btn--outline btn--sm"
                    [routerLink]="['/properties', p.id, 'listing', 'basic']"
                    >Listing</a
                  >
                  <a class="btn btn--text btn--sm" [routerLink]="['/properties', p.id, 'preview']"
                    >Preview</a
                  >
                </div>
              }
            </li>
          } @empty {
            <li class="empty">Nothing here yet.</li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertiesPage {
  protected readonly session = inject(SessionService);
  private readonly views = inject(BookingViewService);
  private readonly router = inject(Router);

  protected readonly rows = computed(() =>
    this.session.myProperties().map((p) => {
      const role = this.session.roleAt(p.id)!;
      return {
        id: p.id,
        name: p.name || `Untitled ${p.type.toLowerCase()}`,
        type: p.type,
        city: p.location.city,
        status: p.status,
        cover: p.photos[0]?.src,
        score: listingQuality(p, this.views.unitCount(p.id), this.views.unpriced(p.id)).score,
        role: ROLE_LABELS[role],
        canEdit: role !== 'front-desk',
      };
    }),
  );

  protected open(id: string): void {
    this.session.openProperty(id);
    void this.router.navigateByUrl('/today');
  }
}
