import type { LayoutText } from '@byh/layout';

export const viewerEnglish = (): LayoutText['viewer'] => ({
  loading: $localize`:@@layout.viewer.loading:Loading the layout`,
  noDesign: (category) =>
    $localize`:@@layout.viewer.noDesign:There is no layout design for “${category}:category:”.`,
  doesNotFit: (category) =>
    $localize`:@@layout.viewer.doesNotFit:This layout does not fit “${category}:category:”.`,
  newer: $localize`:@@layout.viewer.newer:This layout was saved by a newer version of the app. Open this page again to update it.`,
  empty: $localize`:@@layout.viewer.empty:Nothing is drawn yet.`,
  failed: $localize`:@@layout.viewer.failed:The layout could not be loaded. Check your connection, then open this page again.`,
  zoom: $localize`:@@layout.viewer.zoom:Zoom`,
  zoomIn: $localize`:@@layout.viewer.zoomIn:Zoom in`,
  zoomOut: $localize`:@@layout.viewer.zoomOut:Zoom out`,
  fit: $localize`:@@layout.viewer.fit:Fit to screen`,
  keys: ({ one }) =>
    $localize`:@@layout.viewer.keys:Arrow keys go from one ${one}:one: to the next.`,
  keysWhileEditing: $localize`:@@layout.viewer.keysWhileEditing:Arrow keys go from item to item. Enter opens an item, and Shift and Enter select several. Arrow keys move what is selected, and Escape lets it go.`,
});
