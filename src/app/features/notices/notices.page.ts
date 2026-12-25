import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { AnnouncementsService } from '../../core/services/announcements.service';
import { ToastService } from '../../core/services/toast.service';

/** Notices from Book Your Hour. Each person marks their own as read. */
@Component({
  selector: 'app-notices-page',
  imports: [DatePipe],
  template: `
    <div class="page page--narrow">
      <div class="page-head">
        <div>
          <h1 i18n>Notices</h1>
          <p i18n>News and reminders from Book Your Hour.</p>
        </div>
      </div>
      @for (a of service.mine(); track a.id) {
        <article class="panel">
          <div class="panel-head">
            <div>
              <h2>{{ a.title }}</h2>
              <p class="small muted">{{ a.sentAt | date: 'd MMM y, h:mm a' }}</p>
            </div>
            @if (service.unread().includes(a)) {
              <span class="tag" [class]="a.important ? 'tag--wait' : 'tag--info'">{{
                a.important ? texts.important : texts.newText
              }}</span>
            }
          </div>
          <p class="body">{{ a.text }}</p>
          @if (service.unread().includes(a)) {
            <div>
              <button type="button" class="btn btn--outline btn--sm" (click)="read(a.id)" i18n>
                Mark as read<span class="sr-only">: {{ a.title }}</span>
              </button>
            </div>
          }
        </article>
      } @empty {
        <section class="panel">
          <p class="empty" i18n>No notices yet.</p>
        </section>
      }
    </div>
  `,
  styles: `
    .body {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoticesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    important: $localize`Important`,
    newText: $localize`New`,
  };

  protected readonly service = inject(AnnouncementsService);
  private readonly toast = inject(ToastService);

  protected read(id: string): void {
    this.service.markRead(id);
    this.toast.show($localize`Marked as read`);
  }
}
