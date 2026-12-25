import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { SEAT_MAP_TEMPLATES } from '../../core/data/seat-map-templates';
import { newId } from '../../core/ids';
import { EventsService } from '../../core/services/events.service';
import { IconComponent } from '../../ui/icon.component';

/** Names a new seat map, puts it in a space and starts from a template. */
@Component({
  selector: 'app-seat-map-start-page',
  imports: [IconComponent, MatFormFieldModule, MatInputModule, MatSelectModule, RouterLink],
  template: `
    <div class="page page--narrow">
      <a class="btn btn--text back" routerLink="/events"><app-icon name="arrow-left" />Events</a>
      <div class="page-head">
        <div>
          <h1>New seat map</h1>
          <p>Draw it once and use it for as many events as you like.</p>
        </div>
      </div>
      @if (service.spaces().length) {
        <form class="panel" (submit)="$event.preventDefault(); create()">
          <div class="form-grid">
            <mat-form-field>
              <mat-label>Name</mat-label>
              <input
                matInput
                maxlength="40"
                placeholder="Main Hall, theatre style"
                [value]="name()"
                (input)="name.set($any($event.target).value)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Space</mat-label>
              <mat-select [value]="spaceId()" (valueChange)="spaceId.set($event)">
                @for (s of service.spaces(); track s.unitId) {
                  <mat-option [value]="s.unitId">{{ s.label }}, up to {{ s.seats }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <h2>Start with</h2>
          <div class="choices">
            @for (t of templates; track t.id) {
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
            <button type="submit" class="btn" [disabled]="!ready()">Create seat map</button>
          </div>
        </form>
      } @else {
        <section class="panel">
          <p>Seats are set up inside a space, so draw your space plan first.</p>
          <div><a class="btn" routerLink="/booking-view">Open booking view</a></div>
        </section>
      }
    </div>
  `,
  styles: `
    .back {
      justify-self: start;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMapStartPage {
  protected readonly service = inject(EventsService);
  private readonly router = inject(Router);

  protected readonly templates = SEAT_MAP_TEMPLATES;
  protected readonly name = signal('');
  protected readonly spaceId = signal(this.service.spaces()[0]?.unitId ?? '');
  protected readonly templateId = signal(SEAT_MAP_TEMPLATES[0].id);
  protected readonly ready = computed(() => !!this.name().trim() && !!this.spaceId());

  protected create(): void {
    if (!this.ready()) return;
    const template = this.templates.find((t) => t.id === this.templateId())!;
    const id = this.service.createMap(
      this.name().trim(),
      this.spaceId(),
      template.build(newId('s')),
    );
    void this.router.navigate(['/events/seat-maps', id]);
  }
}
