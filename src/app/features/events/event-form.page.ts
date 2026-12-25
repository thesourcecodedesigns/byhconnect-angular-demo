import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { PHOTO_LIBRARY } from '../../core/data/reference.data';
import type { EventCategory, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';

const text = (max: number) =>
  new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(max)],
  });

/** Creates an event, or changes one when the route has an ID. */
@Component({
  selector: 'app-event-form-page',
  imports: [
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './event-form.page.html',
  styles: `
    .back {
      justify-self: start;
    }
    .photos {
      display: grid;
      gap: 0.5rem;
      grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
    }
    .photo {
      padding: 0;
      border: 3px solid transparent;
      border-radius: var(--byh-radius-md);
      background: none;
      cursor: pointer;
      overflow: hidden;
    }
    .photo[aria-pressed='true'] {
      border-color: var(--byh-bg-dark);
    }
    .photo img {
      display: block;
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFormPage implements OnInit {
  readonly id = input<string>();

  protected readonly service = inject(EventsService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly event = computed(() => this.service.event(this.id() ?? ''));
  protected readonly categories: EventCategory[] = ['Concert', 'Comedy', 'Theatre', 'Festival'];
  protected readonly ages = [0, 5, 12, 16, 18, 21];
  protected readonly lengths = [60, 75, 90, 105, 120, 150, 180, 240];
  protected readonly photos = PHOTO_LIBRARY.hall;
  protected readonly image = linkedSignal(() => this.event()?.image ?? this.photos[0]);

  protected readonly form = new FormGroup({
    title: text(60),
    performer: text(60),
    category: new FormControl<EventCategory>('Concert', { nonNullable: true }),
    language: text(30),
    minAge: new FormControl(0, { nonNullable: true }),
    durationMinutes: new FormControl(90, { nonNullable: true }),
    description: text(500),
    seatMapId: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  ngOnInit(): void {
    const event = this.event();
    if (event) {
      this.form.patchValue(event);
      this.form.controls.seatMapId.disable();
    } else if (this.service.maps().length === 1) {
      this.form.controls.seatMapId.setValue(this.service.maps()[0].id);
    }
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { seatMapId, ...value } = this.form.getRawValue();
    const details: Omit<VenueEvent, 'id' | 'propertyId' | 'seatMapId'> = {
      ...value,
      title: value.title.trim(),
      performer: value.performer.trim(),
      language: value.language.trim(),
      description: value.description.trim(),
      image: this.image(),
    };
    let id = this.event()?.id;
    if (id) {
      const problem = this.service.durationProblem(id, details.durationMinutes);
      if (problem) {
        this.toast.show(problem);
        return;
      }
      this.service.saveEvent(id, details);
      this.toast.show('Event saved');
    } else {
      id = this.service.createEvent({ ...details, seatMapId });
      this.toast.show(`${details.title} created. Now add its first show.`);
    }
    void this.router.navigate(['/events', id]);
  }
}
