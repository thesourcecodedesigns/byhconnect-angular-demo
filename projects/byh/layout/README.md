# @byh/layout

Draws table plans, hall spaces, seat maps and stadiums. It uses Angular signals, and each design is downloaded
only when a layout needs it.

| Entry point                                             | What is in it                                                                                       |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@byh/layout`                                           | The saved format and `readLayout`, drawing checks, undo history, limits, texts and `provideLayouts` |
| `@byh/layout/viewer`                                    | `<byh-layout-viewer>`                                                                               |
| `@byh/layout/editor`                                    | `<byh-layout-editor>`, and the parts its tools are made of                                          |
| `@byh/layout/popover`                                   | `<byh-layout-popover>`, a native dialog beside something on the page                                |
| `@byh/layout/out-of-service`                            | `<byh-out-of-service>`, for what is broken or under repair                                          |
| `@byh/layout/categories`                                | Ready categories, with their starting templates                                                     |
| `@byh/layout/tables`                                    | The design for tables and hall spaces. Loaded by the viewer                                         |
| `@byh/layout/seats`                                     | The design for rows of seats. Loaded by the viewer                                                  |
| `@byh/layout/stadium`                                   | The design for stands around a pitch. Loaded by the viewer                                          |
| `@byh/layout/tables/edit`, `seats/edit`, `stadium/edit` | The tools of each design. Loaded by the editor                                                      |

Import from the design entry points and their tools only inside `import()`, or they join the first download.

## Set up

List the categories the app shows. Each one takes settings to replace:

```ts
import { cinema, restaurant, stadium } from '@byh/layout/categories';
import { provideLayouts } from '@byh/layout';

providers: [provideLayouts(restaurant, cinema, () => stadium({ limits: { stands: 60 } }))];
```

Then show a layout. The viewer finds the design from the category:

```html
<byh-layout-viewer
  category="cinema"
  [layout]="layout()"
  [statuses]="statuses()"
  (pick)="choose($event)"
/>
```

| Input          | Meaning                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------- |
| `category`     | `restaurant`, `hall-spaces`, `hall-events`, `cinema`, `seminar`, `stadium`, or one you add  |
| `config`       | Settings of the category to replace here only: words, limits, landmarks, templates, pitch   |
| `layout`       | The drawing                                                                                 |
| `floorId`      | The floor, level or stand to show. `[(floorId)]` also works                                 |
| `part`         | `auto`, `overview` or `floor`. In `auto`, a stadium shows its stands until one is open      |
| `statuses`     | What is free, chosen, taken or closed, by unit ID. A stadium map then counts the free seats |
| `outOfService` | What is broken or under repair. Guests cannot choose it, whatever its status is             |
| `selectedId`   | The unit with a ring around it                                                              |
| `selectedIds`  | While editing, several items that are selected together and move together                   |
| `selectMany`   | While editing, every click adds an item or takes it away, without holding Shift             |
| `openId`       | The unit, landmark or stand whose popover is open. Screen readers say so                    |
| `problemIds`   | Units, landmarks or stands to mark in red                                                   |
| `pickAny`      | Taken units can be chosen too                                                               |
| `editable`     | Items can be dragged, or moved with the arrow keys once they are selected                   |
| `backdrop`     | A photo under the drawing                                                                   |

Outputs are `pick`, `floorIdChange`, `moved` and, while editing, `opened` after a
click that was not a drag. While `openId` is set, `menu` tells where an item was right clicked.

The drawing is one stop for the Tab key. The arrow keys go from item to item, Home and End go to the ends of a line, and
with Ctrl to the first and the last item.

### Zoom

While the smallest item is less than 24 pixels wide, such as a seat on a phone, buttons to zoom appear above the
drawing. Two fingers, or Ctrl and the mouse wheel, zoom too. The drawing then scrolls inside its own frame, and another
floor or stand starts at its full size again. So do not give the viewer a `min-width`, or the zoom is not offered.

## Edit a layout

```html
<byh-layout-editor category="cinema" [(layout)]="draft" [extraProblems]="problems()">
  <span editorStatus>Draft saved</span>
</byh-layout-editor>
```

| Input or output | Meaning                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `category`      | As for the viewer                                                                                      |
| `config`        | As for the viewer                                                                                      |
| `layout`        | The draft. Every change comes back at once. While it is `null`, the editor offers the templates        |
| `outOfService`  | As for the viewer. The right-click menu changes it, so save it with `[(outOfService)]`                 |
| `extraProblems` | What the app found wrong, such as a table with upcoming bookings. The editor checks the drawing itself |

Text marked `editorStatus` is shown beside the undo buttons, and other content above the checks. Undo steps are
forgotten when the app shows another drawing. On a phone, the editor shows a list instead of the drawing.
Ctrl+Z undoes, and Ctrl+Y or Ctrl+Shift+Z redoes.

### Several items at once

Hold Shift and click, draw a box on empty floor, or turn on "Select several", which also works on a touch screen. With
the keyboard, use Shift and Enter, or Ctrl+A. A bar then offers to line up, copy, disable or remove all of them, or to
change their section. Dragging one of them, or the arrow keys, moves them all, and seats move with their row. Each change
is one step to undo. Esc lets go of them. The arrow keys move an item only while it is selected.

### Rows

`rowShape` of a floor curves its rows, or angles the blocks at the sides to the stage. The saved positions stay the ones
of straight rows, and `placementOf` gives the place where each seat is drawn. An app that does not know `rowShape` draws
the rows straight. A row that is longer than the plan makes the plan wider, up to the limit `seatsPerRow`.

A row keeps its place and its removed seats when its size or aisles change. Its popover can put removed seats back.

## The popover

Clicking an item, pressing Enter on it or adding one opens a popover beside it with its values. Changes count at
once and can be undone. Esc, the close button or a click on empty floor closes it. On a phone, the list has the same
fields.

To use your own fields, put a template for that kind of item in the editor. The other kinds keep the library's:

```html
<byh-layout-editor category="restaurant" [(layout)]="draft">
  <ng-template byhItemForm="table" let-table let-edit="edit">
    <byh-number-field
      label="Guests"
      [max]="12"
      [value]="table.seats"
      (changed)="edit({ seats: $event })"
    />
  </ng-template>
</byh-layout-editor>
```

Import `ItemForm`, and `ItemActions` for `byhItemActions`, which replaces the buttons below the fields in the same way.

| Kind       | The item                                           | What `edit` takes                       |
| ---------- | -------------------------------------------------- | --------------------------------------- |
| `table`    | The unit                                           | `label`, `seats`, `sectionId`, `shape`  |
| `space`    | The unit                                           | `label`, `seats`, `sectionId`, `w`, `h` |
| `seat`     | The row of the seat, and the seat itself as `seat` | `row`, `size`, `aisles`, `tierId`       |
| `landmark` | The landmark                                       | `label`, `w`, `h`                       |
| `stand`    | The floor                                          | `label`, `gate`, `ring`, `tierId`       |

- Each `edit` is one step to undo. The template also gets `close`.
- The types follow the kind, so a wrong name fails the build.
- `edit` does not limit numbers. The fields of the library do, with `min` and `max`.
- Keep a value the drawing does not have, such as a minimum spend, in your app under the `unitId`.
- Put buttons in an `ngToolbar` from `@angular/aria/toolbar`, so that they are one stop for the Tab key.

### The right-click menu

A right click with a mouse opens a menu at the pointer instead. It offers to edit, disable or enable, copy, turn or
remove the item. For a seat it can disable just that seat or its whole row. A long touch and the keyboard do not open
it, and everything in it can be done from the popover or `<byh-out-of-service>` too.

Disabling takes the item out of service without a reason. It counts at once and is not one of the undo steps. The
message about it has its own Undo button, and the same menu enables the item again. The editor sends `outOfServiceChange`, and the app must save it.

### Use it elsewhere

`<byh-layout-popover>` also works by itself. Render it while it should be open:

```html
@if (open()) {
<byh-layout-popover [anchor]="button" (closed)="open.set(false)">
  <h2 popoverTitle>Opening hours</h2>
  ...
  <div popoverActions>...</div>
</byh-layout-popover>
}
```

`anchor` is a function that returns the element it belongs to. The page behind it stays in use.

## Read a saved drawing

Give every drawing that comes from a server or the browser's storage to `readLayout` first. It checks the drawing, and
upgrades one that an older version of the library saved:

```ts
const read = readLayout(await response.json());
if (read.ok) layout.set(read.layout);
else console.error(`The layout is ${read.reason} at ${read.at}`);
```

- `upgraded` is true when the drawing was older. The app can then save it again.
- The reason `newer` means that a newer app saved it. The viewer and the editor say so too, and the editor does not
  change such a drawing. Reload the page, or update the library.
- The reason `damaged` means that a value is missing or of the wrong kind, and `at` names the first one, such as
  `floors[0].units[3].x`.
- Fields the library does not know stay in the drawing.
- What a partner can correct, such as a table without a number, is not damage. `checkLayout` finds that.

To change the format, raise `schemaVersion` and add a step to `UPGRADES` in `src/lib/read-layout.ts`. A step turns a
drawing into the next version, and drawings go through every step since they were saved. Do this for any change that an
older app would draw wrongly, such as a new shape.

## Take something out of service

A damaged seat, a table under repair or a closed stand is not the same as a booked one, so it is kept apart from
`statuses` and from the drawing. It counts at once, for every version of the drawing:

```html
<byh-out-of-service category="stadium" [layout]="layout()" [(outOfService)]="out" />

<byh-layout-viewer category="stadium" [layout]="layout()" [outOfService]="out()" />
```

`<byh-out-of-service>` works with every category. The partner chooses one or more units, a whole row, or a whole
floor or stand, and writes a reason. Content inside it is shown below its list.

The value has the reason for each ID, and starts as `ALL_IN_SERVICE`:

```ts
const out: OutOfService = {
  units: { 'stand-b-C12': 'Broken seat' },
  floors: { 'stand-d': 'Roof repair' },
};
```

- Guests see a cross and the words "out of service", never the reason. They cannot open a stand that is out as a whole.
- With `pickAny` or `editable`, a partner can still choose everything.
- A unit that is already booked stays booked. The app decides what to do with the booking.
- `outOfServiceIds`, `isOutOfService`, `takeOut` and `putBack` from `@byh/layout` do the same in code. Use the first
  one to refuse a booking on the server side too. `standsOf` counts these seats as `out`.

## Colours

The drawing follows the page's light or dark `color-scheme`. To use your own colours, set any of these on `:root`
or on a parent: `--byh-layout-` followed by `font`, `text`, `muted`, `surface`, `landmark`, `grid`, `hover`, `strong`,
`on-strong`, `entrance-text`, `picked`, `held`, `held-line`, `out-line`, `focus`, `problem`, `panel-line`,
`control-line`, `off` or `radius`. Set `--byh-layout-top` to the height of a bar that stays at the top of your page, so
that the messages of the editor stay below it.

## Settings of a category

Pass any of these to a category in `provideLayouts`, or to one viewer or editor with `[config]`. What you leave out
keeps its value.

| Setting      | Meaning                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| `words`      | `one` and `many`, such as "table" and "tables", the word for each `status`, and `outOfService`               |
| `limits`     | `label` length, `capacity` of one table or space, `unitsPerFloor`, `seatsPerRow`, price `tiers` and `stands` |
| `landmarks`  | What a partner can add, with a starting size                                                                 |
| `templates`  | The drawings to start from                                                                                   |
| `fromCounts` | Draws a first layout from the number of tables of each size. The editor asks for them if this is set         |
| `features`   | `floors`: floors or levels can be added. `trace`: a photo can be traced                                      |
| `pitch`      | `cricket` or `field`, for a stadium                                                                          |
| `design`     | The drawing and the tools to load                                                                            |

The limits start at 1,000 units on a floor, 60 seats in a row, 6 price tiers and 40 stands.

## Languages

Every text is marked with `$localize`, from Angular's own i18n package `@angular/localize`. English is the source, and
`locales/hi.json` (Hindi) and `locales/ml.json` (Malayalam) come with the library.

An app needs the package, and `"polyfills": ["@angular/localize/init"]` in its build options. Then choose one way:

**While the app runs**, with one build for every language. Load the file before the app starts:

```ts
import { loadTranslations } from '@angular/localize';

const { default: hindi } = await import('@byh/layout/locales/hi.json');
loadTranslations(hindi.translations);
await bootstrapApplication(App, appConfig);
```

Each text is translated when it is first read, so load the page again after somebody chooses another language. List the
categories as `provideLayouts(restaurant, () => cinema({ … }))`, because they hold texts too.

**While the app is built**, with one build for each language: name the files under `i18n.locales` in `angular.json`.

To add a language, copy a file in `locales`, change its `locale` and its texts, and add it to
`tools/check-translations.mjs`. `npm run test:translations` finds texts that are missing, no longer used, or without one
of their `{$placeholders}`.

- A text whose form depends on a number has one message for one thing (`.one`) and one for several (`.many`).
- Hindi and Malayalam texts leave the word for a table, seat or space unchanged in every sentence, so that a category can
  use another word. In Hindi, choose a feminine one.
- Names in a drawing, such as "Balcony", are saved with it and belong to the partner. Only the names that new things
  start with, and those in templates, come from here.

### Other words

`provideLayoutText` changes the wording in one app. Anything left out stays as it is:

```ts
provideLayoutText({
  editor: { problems: (count) => (count === 1 ? '1 mistake' : `${count} mistakes`) },
});
```

- `LayoutText` lists every text, in one group for each entry point. A text with a number or a name in it is a function.
- You can also pass a function. It can use `inject`, and it runs once.
- `words`, `landmarks` and `templates` are settings of each category. Change them there.
- Outside a component, pass your texts to `checkLayout` as its third value, and your own way to write a gate to
  `standName`.

## Add a category

When an existing design suits it, a category is only settings. A bus is rows of seats:

```ts
import { cinema } from '@byh/layout/categories';

const bus = {
  ...cinema({ limits: { unitsPerFloor: 60 }, features: { floors: false } }),
  id: 'bus',
};

provideLayouts(cinema, bus);
```

Then use `category="bus"`. Give it its own `templates` too, because these are still the ones of a cinema.

For a new way of drawing, write two components and name them in `design`:

```ts
design: {
  id: 'boat',
  view: () => import('./boat-drawing').then((m) => m.BoatDrawing),
  edit: () => import('./boat-editor').then((m) => m.BoatEditor),
}
```

- The drawing injects `LAYOUT_VIEW` from `@byh/layout/viewer`. Extending `FloorDrawing` gives it choosing, dragging
  and the keyboard. Put the ID of each item in `data-item`. `seats/src/seats-drawing.ts` is the shortest example.
- The editor injects `LAYOUT_EDITING` from `@byh/layout/editor` and fills `<byh-editor-frame>` with its own tools. Its
  `[open]` input is what the popover shows and what the menu adds, and its `item` and `itemActions` templates are the default fields and buttons.
  `seats/edit/src/seats-editor.ts` is the shortest example. Leave `edit` out for a category that is only shown.

## Work on it

Open `/layout-demo` in the app to try every category, with the editor beside the guest view. Nothing there is saved.

`npm run build:layout` builds it and `npm run test:layout` tests it.

`npm run test:browsers` runs the tests in `e2e` against `npm run build`, in Chromium, Firefox and WebKit, the engine of
Safari. Install the browsers once with `npx playwright install`. GitHub runs all of these tests on every pull request.
