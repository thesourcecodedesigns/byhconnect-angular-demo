import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Property, PropertyStatus } from '../../core/models';
import { PropertiesService } from '../../core/services/properties.service';
import { VendorsService } from '../../core/services/vendors.service';
import { StatusTagComponent } from '../../ui/status-tag.component';
import { TermPipe } from '../../ui/term.pipe';

type Filter = 'waiting' | Exclude<PropertyStatus, 'in-review'>;

@Component({
  selector: 'app-review-queue-page',
  imports: [TermPipe, DatePipe, RouterLink, StatusTagComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 i18n>Property reviews</h1>
          <p i18n>Check new listings and edits before guests see them. The oldest are first.</p>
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
                <a class="link" [routerLink]="['/admin/listings/properties', p.id]">{{
                  p.name || texts.untitled((p.type | term).toLowerCase())
                }}</a>
                <p class="small muted">
                  {{ p.type | term }}{{ p.location.city ? ', ' + p.location.city : '' }}.
                  {{ vendorName(p) }}.
                  @if (waitingSince(p); as since) {
                    {{ p.pendingEdit && p.status === 'live' ? texts.editSent : texts.sent }}
                    {{ since | date: 'd MMM, h:mm a' }}.
                  }
                </p>
              </div>
              @if (p.pendingEdit && p.status === 'live') {
                <span class="tag tag--info" i18n>Listing edit</span>
              } @else {
                <app-status-tag [status]="p.status" />
              }
            </li>
          } @empty {
            <li class="empty">
              {{ filter() === 'waiting' ? texts.nothingIsWaitingFor : texts.noPropertiesHere }}
            </li>
          }
        </ul>
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewQueuePage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    untitled: (type: unknown) => $localize`Untitled ${type}:type:`,
    editSent: $localize`Edit sent`,
    sent: $localize`Sent`,
    nothingIsWaitingFor: $localize`Nothing is waiting for review.`,
    noPropertiesHere: $localize`No properties here.`,
  };

  private readonly service = inject(PropertiesService);
  private readonly vendors = inject(VendorsService);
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
        ['waiting', $localize`To review`],
        ['changes-requested', $localize`With the partner`],
        ['live', $localize`Live`],
        ['suspended', $localize`Suspended`],
        ['draft', $localize`Drafts`],
      ] as [Filter, string][]
    ).map(([id, label]) => ({ id, label, count: this.groups()[id].length })),
  );

  protected vendorName(p: Property): string {
    return this.vendors.byId(p.vendorId)?.businessName ?? $localize`No vendor`;
  }

  protected waitingSince(p: Property): string | null {
    return p.status === 'live'
      ? (p.pendingEdit?.submittedAt ?? null)
      : p.status === 'draft'
        ? null
        : p.submittedAt;
  }
}
