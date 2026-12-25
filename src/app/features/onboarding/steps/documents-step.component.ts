import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DOCUMENT_NAMES, expiryText } from '../../../core/data/documents';
import type { Property } from '../../../core/models';
import { DocumentsService } from '../../../core/services/documents.service';
import { PropertiesService } from '../../../core/services/properties.service';
import { SessionService } from '../../../core/services/session.service';
import { IconComponent } from '../../../ui/icon.component';
import { mask } from '../../../ui/mask';
import { ListingStep } from '../listing-step';

const pattern = (p: RegExp) =>
  new FormControl('', { nonNullable: true, validators: Validators.pattern(p) });

@Component({
  selector: 'app-documents-step',
  imports: [
    DatePipe,
    IconComponent,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  providers: [{ provide: ListingStep, useExisting: DocumentsStepComponent }],
  templateUrl: './documents-step.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentsStepComponent extends ListingStep implements OnInit {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    addTheRenewedOne: $localize`Add the renewed one and its new end date.`,
    addTheDate: $localize`Add the date.`,
    notRegistered: $localize`Not registered`,
    notAdded: $localize`Not added`,
    replaceProof: $localize`Replace proof`,
    addProofOfOwnership: $localize`Add proof of ownership or lease`,
    theDemoKeepsThe: $localize`The demo keeps the file name only`,
  };

  readonly property = input.required<Property>();
  private readonly session = inject(SessionService);
  private readonly properties = inject(PropertiesService);

  protected readonly isOwner = computed(() => this.session.roleAt(this.property().id) === 'owner');
  protected readonly open = signal(false);
  protected readonly mask = mask;
  protected readonly expiryText = expiryText;
  protected readonly documentNames = DOCUMENT_NAMES;
  private readonly documents = inject(DocumentsService);
  /** Licences and leases that have ended, end soon or have no date. */
  protected readonly alerts = computed(() =>
    this.documents.of(this.property()).filter((d) => d.state !== 'ok'),
  );

  protected readonly form = new FormGroup({
    pan: pattern(/^[A-Z]{5}\d{4}[A-Z]$/i),
    gstRegistered: new FormControl(false, { nonNullable: true }),
    gstin: pattern(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i),
    fssai: pattern(/^\d{14}$/),
    fssaiExpires: new FormControl('', { nonNullable: true }),
    ownershipProof: new FormControl('', { nonNullable: true }),
    leased: new FormControl(false, { nonNullable: true }),
    leaseExpires: new FormControl('', { nonNullable: true }),
    accountName: new FormControl('', { nonNullable: true, validators: Validators.maxLength(80) }),
    accountNumber: pattern(/^\d{9,18}$/),
    ifsc: pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/i),
  });

  ngOnInit(): void {
    this.form.setValue(this.property().documents);
    // Nothing sensitive is stored yet, so there is nothing to protect or log.
    const d = this.property().documents;
    this.open.set(!d.pan && !d.accountNumber && !d.gstin);
  }

  protected reveal(): void {
    this.properties.logDocumentView(this.property().id);
    this.open.set(true);
  }

  protected chooseFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.form.controls.ownershipProof.setValue(file.name);
  }

  collect(): Partial<Property> | null {
    if (!this.isOwner() || !this.open()) return {};
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }
    const d = this.form.getRawValue();
    return {
      documents: {
        ...d,
        pan: d.pan.toUpperCase(),
        gstin: d.gstRegistered ? d.gstin.toUpperCase() : '',
        leaseExpires: d.leased ? d.leaseExpires : '',
        ifsc: d.ifsc.toUpperCase(),
        accountName: d.accountName.trim(),
      },
    };
  }
}
