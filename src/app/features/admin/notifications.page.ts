import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import {
  CHANNELS,
  NOTICE_EVENTS,
  PLACEHOLDERS,
  fillIn,
  noticeProblem,
} from '../../core/data/guest-notices';
import { MockStore } from '../../core/data/mock-store';
import type { NoticeChannel, NoticeEventId, NoticeRule, SentNotice } from '../../core/models';
import { NotificationsService } from '../../core/services/notifications.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';

type Tab = 'rules' | 'sent';

/** Which events guests hear about, how, and in which words. */
@Component({
  selector: 'app-notifications-page',
  imports: [
    DatePipe,
    IconComponent,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
  ],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Guest notifications</h1>
          <p>
            What guests are told, and how. The demo lists each message under Sent and sends nothing.
          </p>
        </div>
      </div>
      <div class="row" role="group" aria-label="View">
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="tab() === 'rules'"
          (click)="tab.set('rules')"
        >
          Messages
        </button>
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="tab() === 'sent'"
          (click)="tab.set('sent')"
        >
          Sent <span class="num">{{ service.sent().length }}</span>
        </button>
      </div>
      @if (!session.can('notifications')) {
        <p class="notice">
          <app-icon name="lock" /><span>You can see these messages but not change them.</span>
        </p>
      }
      @if (tab() === 'rules') {
        <section class="panel panel--flush">
          <ul class="list">
            @for (r of service.rules(); track r.id) {
              @let e = events[r.id];
              <li>
                <div class="grow">
                  <p class="row">
                    <strong>{{ e.name }}</strong>
                    @for (c of channels; track c.id) {
                      @if (r.channels[c.id]) {
                        <span class="tag tag--info">{{ c.name }}</span>
                      }
                    }
                    @if (isOff(r)) {
                      <span class="tag">Off</span>
                    }
                  </p>
                  <p class="small muted">
                    {{ e.when }}{{ e.timed ? '. The server sends it, so the demo never does' : '' }}
                  </p>
                  @if (draft()?.id === r.id) {
                    <form class="stack edit" (submit)="$event.preventDefault(); save()">
                      <div class="row">
                        @for (c of channels; track c.id) {
                          <mat-checkbox
                            [checked]="draft()!.channels[c.id]"
                            (change)="toggle(c.id, $event.checked)"
                            >{{ c.name }}</mat-checkbox
                          >
                        }
                      </div>
                      <mat-form-field>
                        <mat-label>Title</mat-label>
                        <input
                          matInput
                          maxlength="80"
                          autocomplete="off"
                          [value]="draft()!.title"
                          (input)="patch({ title: $any($event.target).value })"
                        />
                      </mat-form-field>
                      <mat-form-field>
                        <mat-label>Message</mat-label>
                        <textarea
                          matInput
                          rows="3"
                          maxlength="300"
                          [value]="draft()!.text"
                          (input)="patch({ text: $any($event.target).value })"
                        ></textarea>
                      </mat-form-field>
                      <p class="small muted">
                        Filled in when it is sent: {{ words(r) }}.
                        @if (draft()!.channels.sms) {
                          SMS wording must also be registered with the telecom operators (DLT)
                          before it can be sent in India.
                        }
                      </p>
                      @if (problem(); as why) {
                        <p class="notice notice--bad" role="alert">
                          <app-icon name="circle-alert" /><span>{{ why }}</span>
                        </p>
                      }
                      <div class="sample">
                        <strong>{{ preview(draft()!.title, r.id) }}</strong>
                        <p>{{ preview(draft()!.text, r.id) }}</p>
                      </div>
                      <div class="row">
                        <button type="submit" class="btn" [disabled]="!!problem()">
                          Save message
                        </button>
                        <button type="button" class="btn btn--text" (click)="draft.set(null)">
                          Cancel
                        </button>
                      </div>
                    </form>
                  } @else {
                    <p>
                      <strong class="title">{{ preview(r.title, r.id) }}</strong>
                      {{ preview(r.text, r.id) }}
                    </p>
                  }
                </div>
                @if (session.can('notifications') && draft()?.id !== r.id) {
                  <button type="button" class="btn btn--text btn--sm" (click)="draft.set(r)">
                    Edit<span class="sr-only"> {{ e.name }}</span>
                  </button>
                }
              </li>
            }
          </ul>
        </section>
      } @else {
        <section class="panel panel--flush">
          <ul class="list">
            @for (n of sent(); track n.id) {
              <li>
                <div class="grow">
                  <strong>{{ n.title }}</strong>
                  <p>{{ n.text }}</p>
                  <p class="small muted">
                    @if (session.can('guests', 'see')) {
                      <a class="link" [routerLink]="['/admin/guests', n.guestId]">{{ name(n) }}</a>
                    } @else {
                      <span>{{ name(n) }}</span>
                    }
                    <span class="num"> {{ n.at | date: 'd MMM, h:mm a' }}, by {{ ways(n) }}</span>
                  </p>
                </div>
              </li>
            } @empty {
              <li class="empty">
                Nothing sent yet. Confirm or cancel a booking, and the message shows here.
              </li>
            }
          </ul>
          @if (service.sent().length > sent().length) {
            <div class="row" style="padding: 1rem 1.25rem">
              <button type="button" class="btn btn--outline" (click)="limit.set(limit() + 25)">
                Show more ({{ service.sent().length - sent().length }} left)
              </button>
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: `
    .title {
      display: block;
      font-weight: 500;
    }
    .edit {
      margin-top: 0.75rem;
    }
    .sample {
      max-width: 24rem;
      padding: 0.75rem 1rem;
      border: 1px solid var(--byh-border-subtle);
      border-radius: var(--byh-radius-md);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage {
  protected readonly service = inject(NotificationsService);
  protected readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly guests = inject(MockStore).select('guests');

  protected readonly events = NOTICE_EVENTS;
  protected readonly channels = CHANNELS;
  protected readonly tab = signal<Tab>('rules');
  protected readonly limit = signal(25);
  protected readonly sent = computed(() => this.service.sent().slice(0, this.limit()));
  protected readonly draft = signal<NoticeRule | null>(null);
  protected readonly problem = computed(() => (this.draft() ? noticeProblem(this.draft()!) : null));

  protected preview(text: string, id: NoticeEventId): string {
    // The code of a ticket does not look like the code of a booking.
    return fillIn(
      text,
      id === 'ticket-answered' ? { ...PLACEHOLDERS, code: 'T1043' } : PLACEHOLDERS,
    );
  }

  protected isOff(r: NoticeRule): boolean {
    return !Object.values(r.channels).some(Boolean);
  }

  protected words(r: NoticeRule): string {
    return NOTICE_EVENTS[r.id].words.map((w) => `{${w}}`).join(', ');
  }

  protected name(n: SentNotice): string {
    return this.guests().find((g) => g.id === n.guestId)?.name ?? '';
  }

  protected ways(n: SentNotice): string {
    return CHANNELS.filter((c) => n.channels.includes(c.id))
      .map((c) => c.name)
      .join(', ');
  }

  protected patch(change: Partial<NoticeRule>): void {
    this.draft.update((d) => d && { ...d, ...change });
  }

  protected toggle(id: NoticeChannel, on: boolean): void {
    this.patch({ channels: { ...this.draft()!.channels, [id]: on } });
  }

  protected save(): void {
    const problem = this.service.save(this.draft()!);
    if (!problem) this.draft.set(null);
    this.toast.show(problem ?? 'Saved. New messages use these words.');
  }
}
