# @byh/layout

Draws table plans, hall spaces, seat maps and stadiums. It uses Angular signals, and each design is downloaded
only when a layout needs it.

| Entry point                                             | What is in it                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@byh/layout`                                           | The saved format, drawing checks, undo history, limits and `provideLayouts` |
| `@byh/layout/viewer`                                    | `<byh-layout-viewer>`                                                       |
| `@byh/layout/editor`                                    | `<byh-layout-editor>`, and the parts its tools are made of                  |
| `@byh/layout/categories`                                | Ready categories, with their starting templates                             |
| `@byh/layout/tables`                                    | The design for tables and hall spaces. Loaded by the viewer                 |
| `@byh/layout/seats`                                     | The design for rows of seats. Loaded by the viewer                          |
| `@byh/layout/stadium`                                   | The design for stands around a pitch. Loaded by the viewer                  |
| `@byh/layout/tables/edit`, `seats/edit`, `stadium/edit` | The tools of each design. Loaded by the editor                              |

Import from the design entry points and their tools only inside `import()`, or they join the first download.

## Set up

List the categories the app shows. Each one takes settings to replace:

```ts
import { cinema, restaurant, stadium } from '@byh/layout/categories';
import { provideLayouts } from '@byh/layout';

providers: [provideLayouts(restaurant(), cinema(), stadium({ limits: { stands: 60 } }))];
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

| Input        | Meaning                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------- |
| `category`   | `restaurant`, `hall-spaces`, `hall-events`, `cinema`, `seminar`, `stadium`, or one you add  |
| `config`     | Settings of the category to replace here only: words, limits, landmarks, templates, pitch   |
| `layout`     | The drawing                                                                                 |
| `floorId`    | The floor, level or stand to show. `[(floorId)]` also works                                 |
| `part`       | `auto`, `overview` or `floor`. In `auto`, a stadium shows its stands until one is open      |
| `statuses`   | What is free, chosen, taken or closed, by unit ID. A stadium map then counts the free seats |
| `selectedId` | The unit with a ring around it                                                              |
| `problemIds` | Units, landmarks or stands to mark in red                                                   |
| `pickAny`    | Taken units can be chosen too                                                               |
| `editable`   | Items can be dragged, or moved with the arrow keys                                          |
| `backdrop`   | A photo under the drawing                                                                   |

Outputs are `pick`, `floorIdChange` and `moved`.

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
| `extraProblems` | What the app found wrong, such as a table with upcoming bookings. The editor checks the drawing itself |

Text marked `editorStatus` is shown beside the undo buttons, and other content above the checks. Undo steps are
forgotten when the app shows another drawing. On a phone, the editor shows a list instead of the drawing.

## Colours

The drawing follows the page's light or dark `color-scheme`. To use your own colours, set any of these on `:root`
or on a parent: `--byh-layout-` followed by `font`, `text`, `muted`, `surface`, `landmark`, `grid`, `hover`, `strong`,
`on-strong`, `entrance-text`, `picked`, `held`, `held-line`, `focus`, `problem`, `panel-line`,
`control-line`, `off` or `radius`.

## Work on it

`npm run build:layout` builds it and `npm run test:layout` tests it.
