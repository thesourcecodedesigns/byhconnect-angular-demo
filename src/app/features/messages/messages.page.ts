import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';

import { BookingsService } from '../../core/services/bookings.service';
import { EngagementService } from '../../core/services/engagement.service';
import { PropertiesService } from '../../core/services/properties.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-messages-page',
  imports: [DatePipe, IconComponent, MatFormFieldModule, MatInputModule, RouterLink],
  templateUrl: './messages.page.html',
  styleUrl: './messages.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessagesPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    you: $localize`You`,
  };

  /** The conversation to open, from the address bar. */
  readonly chat = input<string>();

  protected readonly session = inject(SessionService);
  protected readonly service = inject(EngagementService);
  private readonly bookings = inject(BookingsService);
  private readonly properties = inject(PropertiesService);
  private readonly toast = inject(ToastService);
  private readonly thread = viewChild<ElementRef<HTMLElement>>('thread');

  protected readonly openId = linkedSignal<string | null>(() => this.chat() ?? null);
  protected readonly open = computed(
    () => this.service.conversations().find((c) => c.id === this.openId()) ?? null,
  );
  protected readonly booking = computed(() => {
    const id = this.open()?.bookingId;
    return id ? this.bookings.byId(id) : undefined;
  });
  protected readonly unit = computed(() =>
    this.booking() ? this.bookings.unitName(this.booking()!) : '',
  );
  protected readonly text = signal('');
  protected readonly editingNote = signal(false);

  constructor() {
    effect(() => {
      const c = this.open();
      if (c?.unread) untracked(() => this.service.markRead(c.id));
    });
    effect(() => {
      this.open()?.messages.length;
      const el = this.thread()?.nativeElement;
      if (el) queueMicrotask(() => (el.scrollTop = el.scrollHeight));
    });
  }

  protected send(): void {
    const text = this.text().trim();
    if (!text || !this.open()) return;
    this.service.reply(this.open()!.id, text);
    this.text.set('');
  }

  protected saveNote(note: string): void {
    this.properties.setWelcomeNote(this.session.property()!.id, note.trim());
    this.editingNote.set(false);
    this.toast.show($localize`Welcome note saved`);
  }
}
