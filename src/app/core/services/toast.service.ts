import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { MockStore } from '../data/mock-store';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly store = inject(MockStore);

  show(message: string): void {
    const text = this.store.saved()
      ? message
      : $localize`This browser is out of storage, so the change will be lost when you close the page. Remove an uploaded photo or reset the demo data.`;
    this.snackBar.open(text, $localize`Close`, { duration: this.store.saved() ? 4000 : 10000 });
  }
}
