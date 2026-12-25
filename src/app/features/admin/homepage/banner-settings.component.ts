import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { showState } from '../../../core/data/homepage';
import { BANNER_IMAGES } from '../../../core/data/homepage-seed';
import { today } from '../../../core/dates';
import type { Banner, BannerTarget, PropertyKind } from '../../../core/models';
import { HomepageService } from '../../../core/services/homepage.service';
import { SessionService } from '../../../core/services/session.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../ui/confirm.service';
import { IconComponent } from '../../../ui/icon.component';
import { shrinkPhoto } from '../../onboarding/steps/shrink-photo';
import { KIND_NAMES } from '../admin-labels';
import { OrderButtonsComponent } from './order-buttons.component';
import { ScheduleFieldsComponent } from './schedule-fields.component';
import { SHOW_LABELS, datesText } from './show-labels';

@Component({
  selector: 'app-banner-settings',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    OrderButtonsComponent,
    ScheduleFieldsComponent,
  ],
  template: `
    @if (draft(); as d) {
      <form class="panel" (submit)="$event.preventDefault(); save()">
        <h2>{{ d.id ? texts.editBanner : texts.newBanner }}</h2>
        <mat-form-field>
          <mat-label i18n>Title</mat-label>
          <input
            matInput
            maxlength="40"
            autocomplete="off"
            [value]="d.title"
            (input)="patch({ title: $any($event.target).value })"
          />
        </mat-form-field>
        <mat-form-field>
          <mat-label i18n>Text (optional)</mat-label>
          <input
            matInput
            maxlength="80"
            autocomplete="off"
            [value]="d.text"
            (input)="patch({ text: $any($event.target).value })"
          />
        </mat-form-field>
        <div class="stack" role="group" aria-label="Picture" i18n-aria-label>
          <h3 i18n>Picture</h3>
          <div class="pictures">
            @for (p of pictures(); track p.src) {
              <button
                type="button"
                [attr.aria-pressed]="d.image === p.src"
                [attr.aria-label]="p.name"
                (click)="patch({ image: p.src })"
              >
                <img [src]="p.src" alt="" />
              </button>
            }
          </div>
          <div>
            <button type="button" class="btn btn--outline btn--sm" (click)="file.click()" i18n>
              <app-icon name="upload" [size]="16" />Upload a picture
            </button>
            <input #file type="file" accept="image/*" hidden (change)="upload(file)" />
          </div>
        </div>
        <div class="form-grid">
          <mat-form-field>
            <mat-label i18n>When a guest taps it</mat-label>
            <mat-select [value]="d.target.to" (valueChange)="aim($event)">
              <mat-option value="none" i18n>Nothing opens</mat-option>
              <mat-option value="kind" i18n>Open a type of place</mat-option>
              <mat-option value="listing" i18n>Open a listing</mat-option>
              <mat-option value="coupon" i18n>Show a coupon</mat-option>
            </mat-select>
          </mat-form-field>
          @switch (d.target.to) {
            @case ('kind') {
              <mat-form-field>
                <mat-label i18n>Type of place</mat-label>
                <mat-select
                  [value]="$any(d.target).kind"
                  (valueChange)="patch({ target: { to: 'kind', kind: $event } })"
                >
                  @for (k of kinds; track k) {
                    <mat-option [value]="k">{{ names[k] }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
            @case ('listing') {
              <mat-form-field>
                <mat-label i18n>Listing</mat-label>
                <mat-select
                  [value]="$any(d.target).propertyId"
                  (valueChange)="patch({ target: { to: 'listing', propertyId: $event } })"
                >
                  @for (p of service.liveListings(); track p.id) {
                    <mat-option [value]="p.id">{{ p.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
            @case ('coupon') {
              <mat-form-field>
                <mat-label i18n>Coupon</mat-label>
                <mat-select
                  [value]="$any(d.target).couponId"
                  (valueChange)="patch({ target: { to: 'coupon', couponId: $event } })"
                >
                  @for (c of service.coupons(); track c.id) {
                    <mat-option [value]="c.id">{{ c.code }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            }
          }
          <app-schedule-fields [value]="d" (changed)="patch($event)" />
        </div>
        @if (problem()) {
          <p class="notice notice--bad" role="alert">
            <app-icon name="circle-alert" /><span>{{ problem() }}</span>
          </p>
        }
        <div class="row">
          <button type="submit" class="btn">{{ d.id ? texts.saveBanner : texts.addBanner }}</button>
          <button type="button" class="btn btn--text" (click)="draft.set(null)" i18n>Cancel</button>
        </div>
      </form>
    }
    <section class="panel panel--flush">
      <div class="panel-head">
        <div>
          <h2 i18n>Banners</h2>
          <p class="small muted" i18n>Large pictures at the top of the homepage, in this order.</p>
        </div>
        @if (canChange() && !draft()) {
          <button type="button" class="btn btn--outline btn--sm" (click)="edit(null)" i18n>
            <app-icon name="plus" [size]="16" />Add a banner
          </button>
        }
      </div>
      <ul class="list">
        @for (r of rows(); track r.b.id; let first = $first, last = $last) {
          <li>
            <img class="picture" [src]="r.b.image" alt="" />
            <div class="grow">
              <p class="row">
                <strong>{{ r.b.title }}</strong>
                @if (r.blocked) {
                  <span class="tag tag--bad" i18n>Not shown</span>
                } @else {
                  <span class="tag" [class]="labels[r.state].tone">{{
                    labels[r.state].label
                  }}</span>
                }
              </p>
              @if (r.blocked) {
                <p class="small" i18n>Guests do not see it, because {{ r.blocked }}.</p>
              }
              <p class="small muted">{{ r.opens }}</p>
              <p class="small muted">{{ dates(r.b) }}</p>
              @if (canChange()) {
                <div class="row tools">
                  <button type="button" class="btn btn--text btn--sm" (click)="edit(r.b)" i18n>
                    Edit<span class="sr-only"> {{ r.b.title }}</span>
                  </button>
                  @if (r.state !== 'ended') {
                    <button type="button" class="btn btn--text btn--sm" (click)="pause(r.b)">
                      {{ r.b.paused ? texts.resume : texts.pause
                      }}<span class="sr-only"> {{ r.b.title }}</span>
                    </button>
                  }
                  <button type="button" class="btn btn--danger btn--sm" (click)="remove(r.b)" i18n>
                    Delete<span class="sr-only"> {{ r.b.title }}</span>
                  </button>
                </div>
              }
            </div>
            @if (canChange()) {
              <app-order-buttons
                [name]="r.b.title"
                [first]="first"
                [last]="last"
                (moved)="service.moveBanner(r.b.id, $event)"
              />
            }
          </li>
        } @empty {
          <li class="empty" i18n>No banners. The homepage starts with the coupons.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.5rem;
      grid-template-columns: minmax(0, 1fr);
    }
    .picture {
      align-self: flex-start;
      width: 7rem;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--byh-radius-sm);
    }
    .tools {
      margin: 0.25rem 0 0 -0.75rem;
      gap: 0;
    }
    .pictures {
      display: grid;
      gap: 0.5rem;
      grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
    }
    .pictures button {
      padding: 0;
      border: 0;
      border-radius: var(--byh-radius-sm);
      background: none;
      cursor: pointer;
    }
    .pictures button[aria-pressed='true'] {
      box-shadow:
        0 0 0 2px var(--byh-bg-surface),
        0 0 0 4px var(--byh-bg-dark);
    }
    .pictures img {
      width: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: inherit;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerSettingsComponent {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    editBanner: $localize`Edit banner`,
    newBanner: $localize`New banner`,
    saveBanner: $localize`Save banner`,
    addBanner: $localize`Add banner`,
    resume: $localize`Resume`,
    pause: $localize`Pause`,
  };

  protected readonly service = inject(HomepageService);
  private readonly session = inject(SessionService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly canChange = computed(() => this.session.can('homepage'));
  protected readonly names = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly labels = SHOW_LABELS;
  protected readonly dates = datesText;

  protected readonly draft = signal<Banner | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly pictures = computed(() => {
    const image = this.draft()?.image;
    return !image || BANNER_IMAGES.some((p) => p.src === image)
      ? BANNER_IMAGES
      : [{ src: image, name: $localize`Your picture` }, ...BANNER_IMAGES];
  });

  protected readonly rows = computed(() => {
    const day = today();
    return this.service.banners().map((b) => {
      const state = showState(b, day);
      return {
        b,
        state,
        blocked: state === 'running' ? this.service.targetProblem(b, day) : null,
        opens: this.opens(b.target),
      };
    });
  });

  protected edit(b: Banner | null): void {
    this.problem.set(null);
    this.draft.set(b ?? this.service.newBanner());
  }

  protected patch(change: Partial<Banner>): void {
    this.problem.set(null);
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected aim(to: BannerTarget['to']): void {
    const targets: Record<BannerTarget['to'], BannerTarget> = {
      none: { to: 'none' },
      kind: { to: 'kind', kind: 'stay' },
      listing: { to: 'listing', propertyId: '' },
      coupon: { to: 'coupon', couponId: '' },
    };
    this.patch({ target: targets[to] });
  }

  protected async upload(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.patch({ image: await shrinkPhoto(file) });
    } catch {
      this.toast.show($localize`This file cannot be read as a picture. Try a JPG or PNG.`);
    }
  }

  protected save(): void {
    const d = this.draft()!;
    this.problem.set(this.service.bannerProblem(d));
    if (this.problem()) return;
    this.service.saveBanner(d);
    this.draft.set(null);
    this.toast.show(d.id ? $localize`Banner saved` : $localize`Banner added`);
  }

  protected pause(b: Banner): void {
    this.service.pauseBanner(b, !b.paused);
    this.toast.show(
      `“${b.title}” ${b.paused ? $localize`is running again` : $localize`is paused`}`,
    );
  }

  protected async remove(b: Banner): Promise<void> {
    const ok = await this.confirm.ask({
      title: $localize`Delete “${b.title}:title:”?`,
      body: $localize`It leaves the homepage at once. To bring it back later, pause it instead.`,
      action: $localize`Delete banner`,
      danger: true,
    });
    if (!ok) return;
    this.service.removeBanner(b);
    if (this.draft()?.id === b.id) this.draft.set(null);
    this.toast.show($localize`Banner deleted`);
  }

  private opens(t: BannerTarget): string {
    switch (t.to) {
      case 'none':
        return $localize`Opens nothing`;
      case 'kind':
        return $localize`Opens ${KIND_NAMES[t.kind].toLowerCase()}:kind:`;
      case 'listing':
        return $localize`Opens ${this.service.listing(t.propertyId)?.name ?? $localize`a listing that is gone`}:word:`;
      case 'coupon':
        return $localize`Shows the coupon ${this.service.coupons().find((c) => c.id === t.couponId)?.code ?? $localize`that was deleted`}:word:`;
    }
  }
}
