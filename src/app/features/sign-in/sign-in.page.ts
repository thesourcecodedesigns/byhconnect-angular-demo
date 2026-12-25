import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { ACCOUNTS } from '../../core/data/seed.data';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';

@Component({
  selector: 'app-sign-in-page',
  imports: [IconComponent],
  template: `
    <main>
      <div class="photo">
        <img src="/images/photo-courtyard.webp" alt="" />
      </div>
      <section>
        <img class="logo" src="/logo/logo-mark.svg" alt="Book Your Hour" width="50" height="50" />
        <h1>Run your property on Book&nbsp;Your&nbsp;Hour</h1>
        <p class="lead">List your place, set your rates or tables, and look after every booking.</p>

        <h2 id="accounts">Choose a demo account</h2>
        <ul aria-labelledby="accounts">
          @for (a of accounts; track a.email) {
            <li>
              <button type="button" (click)="signIn(a.email)">
                <span>
                  <strong>{{ a.name }}</strong>
                  <span>{{ a.summary }}</span>
                </span>
                <app-icon name="arrow-right" />
              </button>
            </li>
          }
        </ul>
        <p class="note">
          This is a demo with sample data. What you change is saved in this browser only.
        </p>
      </section>
    </main>
  `,
  styleUrl: './sign-in.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly accounts = ACCOUNTS;

  protected signIn(email: string): void {
    this.session.signIn(email);
    void this.router.navigateByUrl('/');
  }
}
