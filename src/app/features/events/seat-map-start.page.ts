import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { LayoutCategories } from '@byh/layout';

import { isSeated } from '../../core/data/reference.data';
import { newId } from '../../core/ids';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';

/** Names a new seat map, puts it in a space and starts from a template. */
@Component({
  selector: 'app-seat-map-start-page',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, MatSelectModule, RouterLink],
  template: `
    <div class="page page--narrow">
      <div class="page-head">
        <div>
          <h1>{{ words().title }}</h1>
          <p>{{ words().intro }}</p>
        </div>
      </div>
      @if (service.seated() || service.spaces().length) {
        <form class="panel" (submit)="$event.preventDefault(); create()">
          <div class="form-grid">
            <mat-form-field>
              <mat-label i18n>Name</mat-label>
              <input
                matInput
                maxlength="40"
                [placeholder]="words().example"
                [value]="name()"
                (input)="name.set($any($event.target).value)"
              />
            </mat-form-field>
            @if (!service.seated()) {
              <mat-form-field>
                <mat-label i18n>Space</mat-label>
                <mat-select [value]="spaceId()" (valueChange)="spaceId.set($event)">
                  @for (s of service.spaces(); track s.unitId) {
                    <mat-option [value]="s.unitId" i18n
                      >{{ s.label }}, up to {{ s.seats }}</mat-option
                    >
                  }
                </mat-select>
              </mat-form-field>
            }
          </div>
          <h2 i18n>Start with</h2>
          <div class="choices">
            @for (t of templates(); track t.id) {
              <button
                type="button"
                class="choice"
                [attr.aria-pressed]="t.id === templateId()"
                (click)="templateId.set(t.id)"
              >
                <app-icon name="armchair" />
                <span>
                  <strong>{{ t.name }}</strong>
                  <span>{{ t.hint }}</span>
                </span>
              </button>
            }
          </div>
          <div>
            <button type="submit" class="btn" [disabled]="!ready()" i18n>
              Create {{ service.roomWord().one }}
            </button>
          </div>
        </form>
      } @else {
        <section class="panel">
          <p i18n>Seats are set up inside a space, so draw your space plan first.</p>
          <div><a class="btn" routerLink="/booking-view" i18n>Open booking view</a></div>
        </section>
      }
    </div>
  `,
  styles: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMapStartPage {
  protected readonly service = inject(EventsService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  private readonly categories = inject(LayoutCategories);
  private readonly kind = computed(() => {
    const kind = this.session.property()?.kind;
    return isSeated(kind) ? kind : 'hall';
  });
  protected readonly templates = computed(
    () => this.categories.get(this.service.category())?.templates ?? [],
  );
  protected readonly words = computed(
    () =>
      ({
        hall: {
          title: $localize`New seat map`,
          intro: $localize`Draw it once and use it for as many events as you like.`,
          example: $localize`Main Hall, theatre style`,
        },
        cinema: {
          title: $localize`New screen`,
          intro: $localize`Draw its seats once. Every showtime on this screen uses them.`,
          example: $localize`Screen 1`,
        },
        seminar: {
          title: $localize`New room`,
          intro: $localize`Draw its seats once. Every seminar in this room uses them.`,
          example: $localize`Main Auditorium`,
        },
        stadium: {
          title: $localize`New ground`,
          intro: $localize`Draw its stands and seats once. Every match on this ground uses them.`,
          example: $localize`Main Ground`,
        },
      })[this.kind()],
  );
  protected readonly name = signal('');
  protected readonly spaceId = signal(this.service.spaces()[0]?.unitId ?? '');
  protected readonly templateId = linkedSignal(() => this.templates()[0].id);
  protected readonly ready = computed(
    () => !!this.name().trim() && (this.service.seated() || !!this.spaceId()),
  );

  protected create(): void {
    if (!this.ready()) return;
    const template = this.templates().find((t) => t.id === this.templateId())!;
    const id = this.service.createMap(
      this.name().trim(),
      this.service.seated() ? null : this.spaceId(),
      template.build(newId('s')),
    );
    void this.router.navigate(['/events/seat-maps', id]);
  }
}
