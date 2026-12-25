const GAP = 12;
const EDGE = 8;

interface Size {
  width: number;
  height: number;
}

interface Rect extends Size {
  x: number;
  y: number;
}

/** Right of the anchor, or left, below or above it where there is room. Always inside the window. */
export const besideAnchor = (anchor: Rect, box: Size, page: Size): { x: number; y: number } => {
  const right = anchor.x + anchor.width + GAP;
  const left = anchor.x - GAP - box.width;
  const below = anchor.y + anchor.height + GAP;
  const above = anchor.y - GAP - box.height;
  const lastX = page.width - EDGE - box.width;
  const lastY = page.height - EDGE - box.height;
  const inside = (value: number, last: number) => Math.max(EDGE, Math.min(value, last));

  if (right <= lastX) return { x: right, y: inside(anchor.y, lastY) };
  if (left >= EDGE) return { x: left, y: inside(anchor.y, lastY) };
  const x = inside(anchor.x, lastX);
  if (below <= lastY) return { x, y: below };
  if (above >= EDGE) return { x, y: above };
  return { x: Math.max(EDGE, lastX), y: inside(anchor.y, lastY) };
};
