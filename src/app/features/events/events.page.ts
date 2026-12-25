import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { allUnits } from '@byh/layout';

import { hasStarted } from '../../core/data/event-rules';
import { isSeated } from '../../core/data/reference.data';
import { today } from '../../core/dates';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { ClockPipe } from '../../ui/time.pipe';
import { showState } from './show-state';
import { TermPipe } from '../../ui/term.pipe';

const WORDS = {
  hall: {
    title: $localize`Events and tickets`,
    intro: $localize`Sell numbered seats for shows in your spaces.`,
    add: $localize`New event`,
    list: $localize`Events`,
    rooms: $localize`Seat maps`,
    addRoom: $localize`Seat map`,
    empty: $localize`No events yet. Draw a seat map, then create an event and put tickets on sale.`,
  },
  cinema: {
    title: $localize`Movies and screens`,
    intro: $localize`The movies you show, and the seats of each screen.`,
    add: $localize`Add a movie`,
    list: $localize`Movies`,
    rooms: $localize`Screens`,
    addRoom: $localize`Screen`,
    empty: $localize`No movies yet. Draw a screen, add a movie, then add its showtimes.`,
  },
  seminar: {
    title: $localize`Seminars and tickets`,
    intro: $localize`Sell numbered seats for seminars, workshops and talks.`,
    add: $localize`New seminar`,
    list: $localize`Seminars`,
    rooms: $localize`Rooms`,
    addRoom: $localize`Room`,
    empty: $localize`No seminars yet. Draw a room, then create a seminar and put tickets on sale.`,
  },
  stadium: {
    title: $localize`Matches and stands`,
    intro: $localize`Sell seats for each match, stand by stand.`,
    add: $localize`New match`,
    list: $localize`Matches`,
    rooms: $localize`Grounds`,
    addRoom: $localize`Ground`,
    empty: $localize`No matches yet. Draw a ground, then add a match and put tickets on sale.`,
  },
};

@Component({
  selector: 'app-events-page',
  imports: [TermPipe, ClockPipe, DatePipe, IconComponent, RouterLink],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>{{ words().title }}</h1>
          <p>{{ words().intro }}</p>
        </div>
        @if (session.canManage()) {
          <a class="btn btn--accent" routerLink="/events/new"
            ><app-icon name="plus" />{{ words().add }}</a
          >
        }
      </div>
      <div class="cols-main">
        <section class="panel panel--flush">
          <h2>{{ words().list }}</h2>
          <ul class="list">
            @for (e of events(); track e.id) {
              <li>
                <img class="thumb" [class.poster]="cinema()" [src]="e.image" alt="" />
                <div class="grow">
                  <a class="link" [routerLink]="['/events', e.id]">{{ e.title }}</a>
                  <p class="small muted">
                    @if (cinema()) {
                      {{ e.certificate }}, {{ e.genre | term }}, {{ e.language | term }}.
                    } @else {
                      {{ e.match ? e.match.format + ' ' : ''
                      }}{{ e.match ? (e.category | term).toLowerCase() : (e.category | term) }}.
                    }
                    @if (e.next; as s) {
                      <ng-container i18n
                        >{{ s.date | date: 'EEE, d MMM' }} at {{ s.time | clock }}.</ng-container
                      >
                      @if (s.status === 'on-sale') {
                        <ng-container i18n>{{ e.sold }} of {{ e.seats }} seats sold.</ng-container>
                      }
                    } @else {
                      <ng-container i18n>No upcoming shows.</ng-container>
                    }
                  </p>
                </div>
                @if (e.state; as state) {
                  <span class="tag {{ state.tone }}">{{ state.label }}</span>
                }
              </li>
            } @empty {
              <li class="muted">
                {{ words().empty }}
              </li>
            }
          </ul>
        </section>
        <section class="panel panel--flush">
          <div class="panel-head">
            <h2>{{ words().rooms }}</h2>
            @if (session.canManage()) {
              <a class="btn btn--outline btn--sm" routerLink="/events/seat-maps/new"
                ><app-icon name="plus" [size]="16" />{{ words().addRoom }}</a
              >
            }
          </div>
          <ul class="list">
            @for (m of maps(); track m.id) {
              <li>
                <div class="grow">
                  @if (session.canManage()) {
                    <a class="link" [routerLink]="['/events/seat-maps', m.id]">{{ m.name }}</a>
                  } @else {
                    <strong>{{ m.name }}</strong>
                  }
                  <p class="small muted" i18n>
                    {{ m.seats }} seats{{
                      m.stands ? texts.inStands(m.stands) : seated() ? '' : texts.inText(m.space)
                    }}
                  </p>
                </div>
                @if (!m.published) {
                  <span class="tag tag--wait" i18n>Draft</span>
                }
              </li>
            } @empty {
              <li class="muted" i18n>No {{ words().rooms.toLowerCase() }} yet.</li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  styles: `
    .poster {
      aspect-ratio: 2 / 3;
      height: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsPage {
  /** Texts inside the expressions of the template. */
  protected readonly texts = {
    inStands: (stands: unknown) => $localize` in ${stands}:stands: stands`,
    inText: (space: unknown) => $localize` in ${space}:space:`,
  };

  protected readonly session = inject(SessionService);
  private readonly service = inject(EventsService);

  protected readonly seated = this.service.seated;
  protected readonly cinema = this.service.isCinema;
  protected readonly words = computed(() => {
    const kind = this.session.property()?.kind;
    return WORDS[isSeated(kind) ? kind : 'hall'];
  });

  /** Events with a coming show first, soonest at the top. */
  protected readonly events = computed(() =>
    this.service
      .events()
      .map((e) => {
        const shows = this.service.showsOf(e.id);
        const next =
          shows.find((s) => s.date >= today() && s.status !== 'cancelled' && !hasStarted(s)) ??
          null;
        const sales = next ? this.service.sales(next) : null;
        const shown = next ?? shows.at(-1);
        return {
          ...e,
          next,
          sold: sales?.sold ?? 0,
          seats: sales?.seats ?? 0,
          state: shown ? showState(shown) : null,
        };
      })
      .sort((a, b) =>
        (a.next ? a.next.date + a.next.time : '9').localeCompare(
          b.next ? b.next.date + b.next.time : '9',
        ),
      ),
  );
  protected readonly maps = computed(() =>
    this.service.maps().map((m) => ({
      id: m.id,
      name: m.name,
      seats: allUnits(m.versions[0]?.layout ?? m.draft).length,
      stands: (m.versions[0]?.layout ?? m.draft).floors.filter((f) => f.stand).length,
      published: m.versions.length > 0,
      space:
        this.service.spaces().find((s) => s.unitId === m.spaceId)?.label ??
        $localize`a space that was removed`,
    })),
  );
}
