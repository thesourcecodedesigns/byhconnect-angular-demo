import type { LayoutText } from '@byh/layout';

export const VIEWER_ENGLISH: LayoutText['viewer'] = {
  loading: 'Loading the layout',
  noDesign: (category) => `There is no layout design for “${category}”.`,
  doesNotFit: (category) => `This layout does not fit “${category}”.`,
  newer: 'This layout was saved by a newer version of the app. Open this page again to update it.',
  empty: 'Nothing is drawn yet.',
  failed: 'The layout could not be loaded. Check your connection, then open this page again.',
  zoom: 'Zoom',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit to screen',
  keys: ({ one }) => `Arrow keys go from one ${one} to the next.`,
  keysWhileEditing:
    'Arrow keys go from item to item. Enter opens an item, and Shift and Enter select several. Arrow keys move what is selected, and Escape lets it go.',
};
