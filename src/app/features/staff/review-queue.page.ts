import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Property, PropertyStatus } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { VendorsService } from '../../core/services/vendors.service';
import { StatusTagComponent } from '../../ui/status-tag.component';

type Filter = 'waiting' | Exclude<PropertyStatus, 'in-review'>;

@Component({
  selector: 'app-review-queue-page',
  imports: [DatePipe, RouterLink, StatusTagComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Property reviews</h1>
          <p>Check new listings and edits before guests see them. The oldest are first.</p>
        </div>
      </div>
      <section class="panel panel--flush">
        <div class="panel-head">
          <div class="row">
            @for (f of filters(); track f.id) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="filter() === f.id"
                (click)="filter.set(f.id)"
              >
                {{ f.label }} <span class="num">{{ f.count }}</span>
              </button>
            }
          </div>
        </div>
        <ul class="list">
          @for (p of rows(); track p.id) {
            <li>
              @if (p.photos[0]; as cover) {
                <img class="thumb" [src]="cover.src" alt="" />
              } @else {
                <span class="thumb"></span>
              }
              <div class="grow">
                <a class="link" [routerLink]="[base(), 'properties', p.id]">{{
                  p.name || 'Untitled ' + p.type.toLowerCase()
                }}</a>
                <p class="small muted">
                  {{ p.type }}{{ p.location.city ? ', ' + p.location.city : '' }}.
                  {{ vendorName(p) }}.
                  @if (waitingSince(p); as since) {
                    {{ p.pendingEdit && p.status === 'live' ? 'Edit sent' : 'Sent' }}
                    {{ since | date: 'd MMM, h:mm a' }}.
                  }
                </p>
              </div>
              @if (p.pendingEdit && p.status === 'live') {
                <span class="tag tag--info">Listing edit</span>
              } @else {
                <app-status-tag [status]="p.status" />
              }
            </li>
          } @empty {
            <li class="empty">
              {{
                filter() === 'waiting' ? 'Nothing is waiting for review.' : 'No properties here.'
              }}
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewQueuePage {
  private readonly service = inject(PropertiesService);
  private readonly vendors = inject(VendorsService);
  protected readonly base = inject(SessionService).reviewsHome;
  protected readonly filter = signal<Filter>('waiting');

  private readonly groups = computed(() => {
    const all = this.service.open();
    const by = (s: PropertyStatus) => all.filter((p) => p.status === s);
    return {
      waiting: this.service.waiting(),
      'changes-requested': by('changes-requested'),
      live: by('live'),
      suspended: by('suspended'),
      draft: by('draft'),
    } satisfies Record<Filter, Property[]>;
  });
  protected readonly rows = computed(() => this.groups()[this.filter()]);
  protected readonly filters = computed(() =>
    (
      [
        ['waiting', 'To review'],
        ['changes-requested', 'With the partner'],
        ['live', 'Live'],
        ['suspended', 'Suspended'],
        ['draft', 'Drafts'],
      ] as [Filter, string][]
    ).map(([id, label]) => ({ id, label, count: this.groups()[id].length })),
  );

  protected vendorName(p: Property): string {
    return this.vendors.byId(p.vendorId)?.businessName ?? 'No vendor';
  }

  protected waitingSince(p: Property): string | null {
    return p.status === 'live'
      ? (p.pendingEdit?.submittedAt ?? null)
      : p.status === 'draft'
        ? null
        : p.submittedAt;
  }
}
