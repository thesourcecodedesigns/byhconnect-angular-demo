import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { PHONE } from '../../../core/data/reference.data';
import type { Property } from '../../../core/models';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';
import { SessionService } from '../../../core/services/session.service';
import { DescriptionDraftComponent } from './description-draft.component';

const DEMO_CODE = '2468';
const THIS_YEAR = new Date().getFullYear();

@Component({
  selector: 'app-basic-step',
  imports: [
    DescriptionDraftComponent,
    IconComponent,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  providers: [{ provide: ListingStep, useExisting: BasicStepComponent }],
  templateUrl: './basic-step.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BasicStepComponent extends ListingStep implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    theDraftIsIn: $localize`The draft is in your description. Guests see it once you save.`,
    theDraftIsIn2: $localize`The draft is in your description. Save to keep it.`,
    email: $localize`Email`,
    mobile: $localize`Mobile`,
    enterAFullEmail: $localize`Enter a full email address`,
    enterAtLeast10: $localize`Enter at least 10 digits`,
    thatCodeIsNot: $localize`That code is not right. `,
  };

  readonly property = input.required<Property>();

  protected readonly session = inject(SessionService);
  protected readonly thisYear = THIS_YEAR;
  protected readonly demoCode = DEMO_CODE;
  protected readonly verifying = signal<'email' | 'mobile' | null>(null);
  protected readonly codeWrong = signal(false);
  protected readonly verified = signal({ email: '', mobile: '' });

  private readonly replacedDescription = signal<string | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.maxLength(80) }),
    description: new FormControl('', { nonNullable: true, validators: Validators.maxLength(600) }),
    yearBuilt: new FormControl<number | null>(null, [
      Validators.min(1700),
      Validators.max(THIS_YEAR),
    ]),
    bookingsSince: new FormControl<number | null>(null, [
      Validators.min(1900),
      Validators.max(THIS_YEAR),
    ]),
    hostType: new FormControl<'individual' | 'business'>('individual', { nonNullable: true }),
    hostLivesHere: new FormControl(false, { nonNullable: true }),
    email: new FormControl('', { nonNullable: true, validators: Validators.email }),
    mobile: new FormControl('', { nonNullable: true, validators: Validators.pattern(PHONE) }),
    whatsapp: new FormControl('', { nonNullable: true, validators: Validators.pattern(PHONE) }),
    landline: new FormControl('', {
      nonNullable: true,
      validators: Validators.pattern(/^[\d\s+-]{6,16}$/),
    }),
  });

  private readonly formValue = toSignal(this.form.valueChanges);
  /** The property with what is typed on this step, so a draft can use it before it is saved. */
  protected readonly typed = computed<Property>(() => {
    const { name = '', ...basic } = this.formValue() ?? {};
    const p = this.property();
    return { ...p, name, basic: { ...p.basic, ...basic } };
  });
  /** Until the listing is saved, the partner can go back to the text they had. */
  protected readonly canUndoDescription = computed(
    () =>
      this.replacedDescription() !== null &&
      this.typed().basic.description !== this.property().basic.description,
  );

  ngOnInit(): void {
    const { name, basic } = this.property();
    this.form.patchValue({ name, ...basic });
    this.verified.set({
      email: basic.emailVerified ? basic.email : '',
      mobile: basic.mobileVerified ? basic.mobile : '',
    });
  }

  protected useDescription(text: string): void {
    this.replacedDescription.set(this.form.controls.description.value);
    this.form.controls.description.setValue(text);
  }

  protected undoDescription(): void {
    this.form.controls.description.setValue(this.replacedDescription() ?? '');
    this.replacedDescription.set(null);
  }

  protected isVerified(field: 'email' | 'mobile'): boolean {
    const value = this.form.controls[field].value.trim();
    return !!value && value === this.verified()[field];
  }

  protected canVerify(field: 'email' | 'mobile'): boolean {
    const c = this.form.controls[field];
    return !!c.value.trim() && c.valid && !this.isVerified(field);
  }

  protected startVerify(field: 'email' | 'mobile'): void {
    this.codeWrong.set(false);
    this.verifying.set(field);
  }

  protected checkCode(code: string): void {
    const field = this.verifying()!;
    if (code.trim() !== DEMO_CODE) {
      this.codeWrong.set(true);
      return;
    }
    this.verified.update((v) => ({ ...v, [field]: this.form.controls[field].value.trim() }));
    this.verifying.set(null);
  }

  collect(): Partial<Property> | null {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }
    const { name, ...basic } = this.form.getRawValue();
    return {
      name: name.trim(),
      basic: {
        ...basic,
        email: basic.email.trim(),
        mobile: basic.mobile.trim(),
        emailVerified: this.isVerified('email'),
        mobileVerified: this.isVerified('mobile'),
      },
    };
  }
}
