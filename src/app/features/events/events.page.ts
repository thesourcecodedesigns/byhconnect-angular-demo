import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { hasStarted } from '../../core/data/event-rules';
import { allUnits } from '../../core/data/layout-checks';
import { isSeated } from '../../core/data/reference.data';
import { today } from '../../core/dates';
import { EventsService } from '../../core/services/events.service';
import { SessionService } from '../../core/services/session.service';
import { IconComponent } from '../../ui/icon.component';
import { ClockPipe } from '../../ui/time.pipe';
import { showState } from './show-state';

const WORDS = {
  hall: {
    title: 'Events and tickets',
    intro: 'Sell numbered seats for shows in your spaces.',
    add: 'New event',
    list: 'Events',
    rooms: 'Seat maps',
    addRoom: 'Seat map',
    empty: 'No events yet. Draw a seat map, then create an event and put tickets on sale.',
  },
  cinema: {
    title: 'Movies and screens',
    intro: 'The movies you show, and the seats of each screen.',
    add: 'Add a movie',
    list: 'Movies',
    rooms: 'Screens',
    addRoom: 'Screen',
    empty: 'No movies yet. Draw a screen, add a movie, then add its showtimes.',
  },
  seminar: {
    title: 'Seminars and tickets',
    intro: 'Sell numbered seats for seminars, workshops and talks.',
    add: 'New seminar',
    list: 'Seminars',
    rooms: 'Rooms',
    addRoom: 'Room',
    empty: 'No seminars yet. Draw a room, then create a seminar and put tickets on sale.',
  },
  stadium: {
    title: 'Matches and stands',
    intro: 'Sell seats for each match, stand by stand.',
    add: 'New match',
    list: 'Matches',
    rooms: 'Grounds',
    addRoom: 'Ground',
    empty: 'No matches yet. Draw a ground, then add a match and put tickets on sale.',
  },
};

@Component({
  selector: 'app-events-page',
  imports: [ClockPipe, DatePipe, IconComponent, RouterLink],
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
                      {{ e.certificate }}, {{ e.genre }}, {{ e.language }}.
                    } @else {
                      {{ e.match ? e.match.format + ' ' : ''
                      }}{{ e.match ? e.category.toLowerCase() : e.category }}.
                    }
                    @if (e.next; as s) {
                      {{ s.date | date: 'EEE, d MMM' }} at {{ s.time | clock }}.
                      @if (s.status === 'on-sale') {
                        {{ e.sold }} of {{ e.seats }} seats sold.
                      }
                    } @else {
                      No upcoming shows.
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
                  <p class="small muted">
                    {{ m.seats }} seats{{
                      m.stands ? ' in ' + m.stands + ' stands' : seated() ? '' : ' in ' + m.space
                    }}
                  </p>
                </div>
                @if (!m.published) {
                  <span class="tag tag--wait">Draft</span>
                }
              </li>
            } @empty {
              <li class="muted">No {{ words().rooms.toLowerCase() }} yet.</li>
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
        'a space that was removed',
    })),
  );
}
