import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { countOf } from '../../core/data/app-settings';
import type { Announcement, PropertyKind } from '../../core/models';
import { AnnouncementsService, type Audience } from '../../core/services/announcements.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { VendorsService } from '../../core/services/vendors.service';
import { ConfirmService } from '../../ui/confirm.service';
import { IconComponent } from '../../ui/icon.component';
import { KIND_NAMES } from './admin-labels';

/** Notices to all vendors, one kind of vendor, or a few chosen ones. */
@Component({
  selector: 'app-announcements-page',
  imports: [
    DatePipe,
    IconComponent,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Announcements</h1>
          <p>
            Notices that vendors and their teams read in the partner app. The demo does not send
            email or SMS.
          </p>
        </div>
        @if (!writing() && canChange()) {
          <button type="button" class="btn btn--accent" (click)="writing.set(true)">
            <app-icon name="plus" />Write a notice
          </button>
        }
      </div>

      @if (writing() && canChange()) {
        <form class="panel" (submit)="$event.preventDefault(); send()">
          <h2>Write a notice</h2>
          <mat-form-field>
            <mat-label>Title</mat-label>
            <input
              matInput
              maxlength="80"
              autocomplete="off"
              [value]="title()"
              (input)="title.set($any($event.target).value)"
            />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Message</mat-label>
            <textarea
              matInput
              rows="4"
              maxlength="1000"
              [value]="text()"
              (input)="text.set($any($event.target).value)"
            ></textarea>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Send to</mat-label>
            <mat-select [value]="to()" (valueChange)="to.set($event)">
              <mat-option value="all">All vendors</mat-option>
              @for (k of kinds; track k) {
                <mat-option [value]="k">Vendors with {{ names[k].toLowerCase() }}</mat-option>
              }
              <mat-option value="chosen">Vendors I choose</mat-option>
            </mat-select>
          </mat-form-field>
          @if (to() === 'chosen') {
            <fieldset>
              <legend>Vendors</legend>
              @for (v of service.reachable(); track v.id) {
                <mat-checkbox
                  [checked]="chosen().includes(v.id)"
                  (change)="toggle(v.id, $event.checked)"
                  >{{ v.businessName }}<span class="muted small">, {{ v.city }}</span></mat-checkbox
                >
              }
            </fieldset>
          }
          <mat-checkbox [checked]="important()" (change)="important.set($event.checked)"
            >Important: keep it at the top of their first screen until they read it</mat-checkbox
          >
          <div class="row">
            <button type="submit" class="btn" [disabled]="!ready()">
              <app-icon name="send" [size]="18" />Send to
              {{ count(recipients().length, 'vendor') }}
            </button>
            <button type="button" class="btn btn--text" (click)="writing.set(false)">Close</button>
          </div>
        </form>
      }

      <section class="panel panel--flush">
        <h2>Sent</h2>
        <ul class="list">
          @for (a of service.all(); track a.id) {
            <li>
              <div class="grow">
                <p class="row">
                  <strong>{{ a.title }}</strong>
                  @if (a.important) {
                    <span class="tag tag--wait">Important</span>
                  }
                </p>
                <p class="body">{{ a.text }}</p>
                <p class="small muted">
                  {{ audience(a) }}. {{ a.sentBy }}, {{ a.sentAt | date: 'd MMM y, h:mm a' }}
                </p>
                @if (service.readCount(a) < a.vendorIds.length) {
                  <details class="small">
                    <summary>
                      Read by {{ service.readCount(a) }} of
                      {{ count(a.vendorIds.length, 'vendor') }}
                    </summary>
                    <p class="muted">Not read yet: {{ notRead(a) }}</p>
                  </details>
                } @else {
                  <p class="small">Read by {{ everyone(a) }}</p>
                }
              </div>
              @if (canChange()) {
                <button
                  type="button"
                  class="btn btn--danger btn--sm"
                  [attr.aria-label]="'Withdraw ' + a.title"
                  (click)="withdraw(a)"
                >
                  Withdraw
                </button>
              }
            </li>
          } @empty {
            <li class="empty">No notices sent yet.</li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    fieldset {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      margin: 0;
      padding: 0.5rem 1rem;
      border: 1px solid var(--byh-border-control);
      border-radius: var(--byh-radius-md);
    }
    legend {
      padding: 0 0.375rem;
      font-size: var(--byh-text-sm);
      font-weight: 600;
    }
    .body {
      max-width: 65ch;
      margin: 0.25rem 0;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    summary {
      cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnnouncementsPage {
  /** Set by the link on a vendor's page. */
  readonly vendor = input<string>();

  protected readonly service = inject(AnnouncementsService);
  private readonly session = inject(SessionService);
  private readonly vendors = inject(VendorsService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly names = KIND_NAMES;
  protected readonly kinds = Object.keys(KIND_NAMES) as PropertyKind[];
  protected readonly count = countOf;
  protected readonly canChange = computed(() => this.session.can('announcements'));

  protected readonly writing = linkedSignal(() => !!this.vendor());
  protected readonly title = signal('');
  protected readonly text = signal('');
  protected readonly important = signal(false);
  protected readonly to = linkedSignal<'all' | 'chosen' | PropertyKind>(() =>
    this.vendor() ? 'chosen' : 'all',
  );
  protected readonly chosen = linkedSignal<string[]>(() => (this.vendor() ? [this.vendor()!] : []));

  private readonly target = computed<Audience>(() => {
    const to = this.to();
    if (to === 'all') return { to };
    return to === 'chosen' ? { to, vendorIds: this.chosen() } : { to: 'kind', kind: to };
  });
  protected readonly recipients = computed(() => this.service.recipients(this.target()));
  protected readonly ready = computed(
    () => !!this.title().trim() && !!this.text().trim() && this.recipients().length > 0,
  );

  protected toggle(id: string, on: boolean): void {
    this.chosen.update((list) => (on ? [...list, id] : list.filter((x) => x !== id)));
  }

  protected audience(a: Announcement): string {
    return a.vendorIds.length === 1
      ? (this.vendors.byId(a.vendorIds[0])?.businessName ?? a.audience)
      : a.audience;
  }

  protected notRead(a: Announcement): string {
    const read = new Set(a.readBy.map((r) => r.vendorId));
    return a.vendorIds
      .filter((id) => !read.has(id))
      .map((id) => this.vendors.byId(id)?.businessName ?? 'A vendor')
      .join(', ');
  }

  protected everyone(a: Announcement): string {
    return a.vendorIds.length === 1 ? 'the vendor' : `all ${a.vendorIds.length} vendors`;
  }

  protected send(): void {
    if (!this.ready()) return;
    const sent = this.service.send(
      { title: this.title(), text: this.text(), important: this.important() },
      this.target(),
    );
    this.title.set('');
    this.text.set('');
    this.important.set(false);
    this.writing.set(false);
    this.toast.show(`Sent to ${countOf(sent, 'vendor')}`);
  }

  protected async withdraw(a: Announcement): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Withdraw “${a.title}”?`,
      body: 'It disappears for every vendor, including those who have read it. This cannot be undone.',
      action: 'Withdraw notice',
      danger: true,
    });
    if (!ok) return;
    this.service.withdraw(a.id);
    this.toast.show('Notice withdrawn');
  }
}
