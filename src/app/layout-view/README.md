# Layout view

Draws a table plan, space plan or seat map as SVG from the layout format in the booking view builder plan. It only depends on Angular and
the layout models, so it can move into a library shared with the guest app without changes.

`StadiumMapComponent` draws the stands of a stadium around the pitch. The stand a guest chooses is one floor, which `LayoutViewComponent` draws.
