import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

export interface ConfirmOptions {
  title: string;
  body: string;
  action: string;
  /** Text of the button that changes nothing. */
  keep?: string;
  danger?: boolean;
  /** When set, the person must choose one of these. */
  reasons?: string[];
  /** When set, the person must write a reason. With `reasons` it is the label of the list. */
  reasonLabel?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p class="body">{{ data.body }}</p>
      @if (data.reasons) {
        <mat-form-field appearance="outline">
          <mat-label>{{ data.reasonLabel ?? 'Reason' }}</mat-label>
          <mat-select [value]="reason()" (valueChange)="reason.set($event)">
            @for (r of data.reasons; track r) {
              <mat-option [value]="r">{{ r }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      } @else if (data.reasonLabel) {
        <mat-form-field appearance="outline">
          <mat-label>{{ data.reasonLabel }}</mat-label>
          <textarea
            matInput
            rows="3"
            maxlength="300"
            (input)="reason.set($any($event.target).value)"
          ></textarea>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button type="button" class="btn btn--text" mat-dialog-close>
        {{ data.keep ?? 'Go back' }}
      </button>
      <button
        type="button"
        class="btn"
        [class.btn--accent]="data.danger"
        [disabled]="needsReason && !reason().trim()"
        (click)="ref.close(reason().trim() || 'yes')"
      >
        {{ data.action }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .body {
      margin-bottom: 1rem;
    }
    mat-dialog-actions {
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmOptions>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ConfirmDialogComponent, string>>(MatDialogRef);
  protected readonly reason = signal('');
  protected readonly needsReason = !!this.data.reasons || !!this.data.reasonLabel;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  /** Resolves to the reason (or 'yes') when confirmed, and undefined when the person goes back. */
  ask(data: ConfirmOptions): Promise<string | undefined> {
    return firstValueFrom(
      this.dialog
        .open<ConfirmDialogComponent, ConfirmOptions, string>(ConfirmDialogComponent, {
          data,
          width: '28rem',
        })
        .afterClosed(),
    );
  }
}
