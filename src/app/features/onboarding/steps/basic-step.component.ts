import { ChangeDetectionStrategy, Component, type OnInit, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import type { Property } from '../../../core/models';
import { IconComponent } from '../../../ui/icon.component';
import { ListingStep } from '../listing-step';

const PHONE = /^\+?[\d\s-]{10,16}$/;
const DEMO_CODE = '2468';
const THIS_YEAR = new Date().getFullYear();

@Component({
  selector: 'app-basic-step',
  imports: [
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
  readonly property = input.required<Property>();

  protected readonly thisYear = THIS_YEAR;
  protected readonly demoCode = DEMO_CODE;
  protected readonly verifying = signal<'email' | 'mobile' | null>(null);
  protected readonly codeWrong = signal(false);
  protected readonly verified = signal({ email: '', mobile: '' });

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

  ngOnInit(): void {
    const { name, basic } = this.property();
    this.form.patchValue({ name, ...basic });
    this.verified.set({
      email: basic.emailVerified ? basic.email : '',
      mobile: basic.mobileVerified ? basic.mobile : '',
    });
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
