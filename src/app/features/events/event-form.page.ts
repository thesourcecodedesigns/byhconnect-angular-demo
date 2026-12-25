import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';

import { PHONE, PHOTO_LIBRARY, POSTERS, SPORTS, isSeated } from '../../core/data/reference.data';
import { MAX_TAGS, tagsFrom, tagsProblem } from '../../core/data/event-rules';
import type { Certificate, EventCategory, Sport, VenueEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../ui/icon.component';
import { shrinkPhoto } from '../onboarding/steps/shrink-photo';
import { TermPipe } from '../../ui/term.pipe';

const text = (max: number) =>
  new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(max)],
  });

const WORDS = {
  hall: {
    one: $localize`event`,
    add: $localize`New event`,
    create: $localize`Create event`,
    performer: $localize`Performer or host`,
    performerError: $localize`Enter who is performing`,
  },
  cinema: {
    one: $localize`movie`,
    add: $localize`Add a movie`,
    create: $localize`Add movie`,
    performer: $localize`Cast`,
    performerError: $localize`Enter the main cast`,
  },
  seminar: {
    one: $localize`seminar`,
    add: $localize`New seminar`,
    create: $localize`Create seminar`,
    performer: $localize`Speaker or host`,
    performerError: $localize`Enter who is speaking`,
  },
  stadium: {
    one: $localize`match`,
    add: $localize`New match`,
    create: $localize`Create match`,
    performer: $localize`Tournament or series`,
    performerError: $localize`Enter the tournament or series`,
  },
};

/** Creates an event, or changes one when the route has an ID. */
@Component({
  selector: 'app-event-form-page',
  imports: [
    TermPipe,
    IconComponent,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './event-form.page.html',
  styles: `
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
    .posters img {
      aspect-ratio: 2 / 3;
    }
    .file:focus-within {
      outline: 2px solid var(--byh-bg-dark);
      outline-offset: 2px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFormPage implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    edit: (one: unknown) => $localize`Edit ${one}:one:`,
    ticketsAreSoldFor: (one: unknown) =>
      $localize`Tickets are sold for the seats of a ${one}:one:. Draw one first.`,
    ticketsAreSoldFrom: $localize`Tickets are sold from a seat map. Draw one first.`,
    title: $localize`Title`,
    name: $localize`Name`,
    eventName: $localize`Event name`,
    sport: $localize`Sport`,
    type: $localize`Type`,
    languages: $localize`Languages`,
    language: $localize`Language`,
    malayalamEnglish: $localize`Malayalam, English`,
    andOver: (a: unknown) => $localize`${a}:a: and over`,
    allAges: $localize`All ages`,
    underLightsFinal: $localize`Under lights, Final`,
    malayalamIndieFolk: $localize`Malayalam, Indie, Folk`,
    ground: $localize`Ground`,
    room: $localize`Room`,
    seatMap: $localize`Seat map`,
    poster: $localize`Poster`,
    photo: $localize`Photo`,
    photo2: (i: unknown) => $localize`Photo ${i}:i:`,
    uploadAPoster: $localize`Upload a poster`,
    uploadAPhoto: $localize`Upload a photo`,
    save: (one: unknown) => $localize`Save ${one}:one:`,
  };

  readonly id = input<string>();

  protected readonly service = inject(EventsService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly event = computed(() => this.service.event(this.id() ?? ''));
  protected readonly cinema = this.service.isCinema;
  private readonly kind = computed(() => {
    const kind = this.session.property()?.kind;
    return isSeated(kind) ? kind : 'hall';
  });
  protected readonly stadium = this.service.isStadium;
  protected readonly word = computed(() => WORDS[this.kind()]);
  protected readonly categories = computed<EventCategory[]>(() =>
    this.stadium()
      ? (Object.keys(SPORTS) as Sport[])
      : this.service.seated()
        ? ['Seminar', 'Workshop', 'Conference', 'Talk']
        : ['Concert', 'Comedy', 'Theatre', 'Festival'],
  );
  protected readonly certificates: { id: Certificate; text: string }[] = [
    { id: 'U', text: $localize`for everyone` },
    { id: 'UA 7+', text: $localize`with a parent under 7` },
    { id: 'UA 13+', text: $localize`with a parent under 13` },
    { id: 'UA 16+', text: $localize`with a parent under 16` },
    { id: 'A', text: $localize`adults only` },
  ];
  protected readonly tagsProblem = tagsProblem;
  protected readonly maxTags = MAX_TAGS;
  protected readonly ages = [0, 5, 12, 16, 18, 21];
  protected readonly lengths = computed(() => [
    ...[60, 75, 90, 105, 120, 150, 180, 240],
    ...(this.service.seated() ? [360, 480] : []),
  ]);
  private readonly uploaded = signal<string | null>(null);
  protected readonly photos = computed(() => {
    const library = this.cinema() ? POSTERS : PHOTO_LIBRARY[this.kind()];
    const own = [this.uploaded(), this.event()?.image].filter((x) => x != null);
    return [...new Set([...own, ...library])];
  });
  protected readonly image = linkedSignal(
    () => this.event()?.image ?? (this.cinema() ? POSTERS.at(-1)! : this.photos()[0]),
  );

  protected readonly form = new FormGroup({
    title: text(60),
    performer: text(60),
    category: new FormControl<EventCategory>('Concert', { nonNullable: true }),
    language: text(30),
    minAge: new FormControl(0, { nonNullable: true }),
    genre: text(30),
    home: text(28),
    away: text(28),
    format: new FormControl(SPORTS.Cricket[0], { nonNullable: true }),
    certificate: new FormControl<Certificate>('U', { nonNullable: true }),
    durationMinutes: new FormControl(90, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.min(1),
        Validators.max(480),
        Validators.pattern(/^\d+$/),
      ],
    }),
    description: text(500),
    organiserPhone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PHONE)],
    }),
    /** Typed with commas between them. */
    tags: new FormControl('', {
      nonNullable: true,
      validators: (c) => (tagsProblem(c.value) ? { tags: true } : null),
    }),
    seatMapId: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  /** The formats of the sport that is chosen, and the one the match already has. */
  protected formats(): string[] {
    const own = this.event()?.match?.format;
    const list = SPORTS[this.form.controls.category.value as Sport] ?? [];
    return own && this.form.controls.category.value === this.event()?.category
      ? [...new Set([own, ...list])]
      : list;
  }

  protected chooseCategory(): void {
    if (this.stadium() && !this.formats().includes(this.form.controls.format.value))
      this.form.controls.format.setValue(this.formats()[0]);
  }

  ngOnInit(): void {
    const { away, format, home, language, title } = this.form.controls;
    if (this.stadium()) {
      // The teams name the match, and a match has no language.
      title.disable();
      language.disable();
      this.form.controls.durationMinutes.setValue(240);
    } else for (const c of [away, format, home]) c.disable();
    const { category, certificate, genre, organiserPhone, seatMapId, tags } = this.form.controls;
    if (this.cinema()) {
      category.setValue('Movie');
      seatMapId.disable();
      organiserPhone.disable();
      tags.disable();
      this.form.controls.durationMinutes.addValidators(Validators.max(360));
    } else {
      if (this.stadium()) category.setValue('Cricket');
      else if (this.service.seated()) category.setValue('Seminar');
      genre.disable();
      certificate.disable();
    }
    const event = this.event();
    if (event) {
      this.form.patchValue({ ...event, ...event.match, tags: event.tags.join(', ') });
      this.form.controls.seatMapId.disable();
    } else {
      organiserPhone.setValue(this.session.property()?.basic.mobile ?? '');
      if (this.service.maps().length === 1) seatMapId.setValue(this.service.maps()[0].id);
    }
  }

  protected async upload(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    try {
      const src = await shrinkPhoto(file);
      this.uploaded.set(src);
      this.image.set(src);
    } catch {
      this.toast.show(
        $localize`${file.name}:name: could not be read. Use a JPG, PNG or WebP photo.`,
      );
    }
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { seatMapId, genre, certificate, tags, home, away, format, ...value } =
      this.form.getRawValue();
    const match = { home: home.trim(), away: away.trim(), format };
    if (this.stadium() && match.home.toLowerCase() === match.away.toLowerCase()) {
      this.toast.show($localize`Enter two different teams`);
      return;
    }
    const details: Omit<VenueEvent, 'id' | 'propertyId' | 'seatMapId'> = {
      ...value,
      title: this.stadium() ? `${match.home} v ${match.away}` : value.title.trim(),
      performer: value.performer.trim(),
      language: value.language.trim(),
      description: value.description.trim(),
      image: this.image(),
      organiserPhone: this.cinema() ? '' : value.organiserPhone.trim(),
      tags: this.cinema() ? [] : tagsFrom(tags),
      ...(this.cinema() ? { genre: genre.trim(), certificate } : {}),
      ...(this.stadium() ? { match } : {}),
    };
    let id = this.event()?.id;
    if (id) {
      const problem = this.service.durationProblem(id, details.durationMinutes);
      if (problem) {
        this.toast.show(problem);
        return;
      }
      this.service.saveEvent(id, details);
      this.toast.show($localize`${details.title}:title: saved`);
    } else {
      id = this.service.createEvent({ ...details, seatMapId });
      this.toast.show(
        this.cinema()
          ? $localize`${details.title}:title: added. Now add its showtimes.`
          : $localize`${details.title}:title: created. Now add its ${this.stadium() ? $localize`date` : $localize`first show`}:word:.`,
      );
    }
    void this.router.navigate(['/events', id]);
  }
}
