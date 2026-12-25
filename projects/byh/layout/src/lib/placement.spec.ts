import {
  type LayoutFloor,
  type RowShape,
  addRows,
  alignItems,
  copyRows,
  freeSpot,
  placementOf,
  redrawRow,
  removedSeats,
  rowsOf,
} from '@byh/layout';
import { cinema } from '@byh/layout/categories';

const start = () => {
  const layout = cinema()
    .templates.map((t) => t.build('x'))
    .find((l) => l.floors[0].units.length)!;
  return { layout, floor: layout.floors[0] };
};

/** The corners of a seat where it is drawn, a little inside its square. */
const corners = (floor: LayoutFloor) => {
  const { seat } = placementOf(floor);
  return floor.units.map((u) => {
    const { x, y, turn } = seat(u);
    const a = (turn * Math.PI) / 180;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => {
      const [dx, dy] = [i * 0.43, j * 0.43];
      return {
        x: x + 0.5 + dx * Math.cos(a) - dy * Math.sin(a),
        y: y + 0.5 + dx * Math.sin(a) + dy * Math.cos(a),
      };
    });
  });
};
type Shape = { x: number; y: number }[];
/** Two boxes are apart when a side of one of them has the other box beyond it. */
const apart = (a: Shape, b: Shape): boolean =>
  [a, b].some((box) =>
    [0, 1].some((i) => {
      const axis = { x: box[i + 1].x - box[i].x, y: box[i + 1].y - box[i].y };
      const along = (s: Shape) => s.map((p) => p.x * axis.x + p.y * axis.y);
      return (
        Math.max(...along(a)) <= Math.min(...along(b)) ||
        Math.max(...along(b)) <= Math.min(...along(a))
      );
    }),
  );

describe('the shape of rows', () => {
  it.each<RowShape>(['gentle', 'strong', 'angled'])(
    'keeps %s rows on the drawing, behind the stage and apart',
    (rowShape) => {
      const { layout, floor } = start();
      addRows(floor, layout, 'n', { count: 2, seats: 40, aisles: 2, tierId: floor.sections[0].id });
      floor.rowShape = rowShape;
      const { height, landmark } = placementOf(floor);
      const seats = corners(floor);
      const stage = floor.landmarks.find((l) => l.kind === 'stage')!;
      for (const p of seats.flat()) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(floor.width);
        expect(p.y).toBeGreaterThan(stage.y + stage.h);
        expect(p.y).toBeLessThanOrEqual(height);
      }
      expect(landmark(stage)).toMatchObject({ x: stage.x, y: stage.y });
      const clashes = seats.flatMap((a, i) =>
        seats.slice(i + 1).flatMap((b, j) => (apart(a, b) ? [] : [[i, i + 1 + j]])),
      );
      expect(clashes).toEqual([]);
    },
  );

  it('makes the plan wider for a long row, and keeps the rest in the middle', () => {
    const { floor } = start();
    const [row] = rowsOf(floor);
    const middle = (seats: { x: number }[]) =>
      (seats[0].x + seats.at(-1)!.x + 1) / 2 - floor.width / 2;
    const second = middle(rowsOf(floor)[1].seats);
    redrawRow(floor, 'n', row, { size: 50 });
    expect(floor.width).toBeGreaterThanOrEqual(52);
    expect(rowsOf(floor)[0].size).toBe(50);
    expect(middle(rowsOf(floor)[1].seats)).toBe(second);
    redrawRow(floor, 'n', rowsOf(floor)[0], { size: 500 });
    expect(rowsOf(floor)[0].size).toBe(60);
  });

  it('copies rows with their gaps and their place', () => {
    const { floor, layout } = start();
    const [first] = rowsOf(floor);
    floor.units = floor.units.filter((u) => u.label !== 'A3');
    for (const u of floor.units) if (u.row === 'A') u.x -= 1;
    const count = rowsOf(floor).length;
    const ids = copyRows(floor, layout, 'n', ['A', 'B']);
    const rows = rowsOf(floor);
    expect(rows.length).toBe(count + 2);
    const copy = rows.at(-2)!;
    expect(removedSeats(copy)).toEqual([3]);
    expect(copy.seats[0].x).toBe(first.seats[0].x);
    expect(new Set(floor.units.map((u) => u.unitId)).size).toBe(floor.units.length);
    expect(ids.length).toBe(copy.seats.length + rows.at(-1)!.seats.length);
  });

  it('lines items up along an edge', () => {
    const items = [
      { x: 1, y: 2, w: 4, h: 4 },
      { x: 7, y: 5, w: 8, h: 2 },
    ];
    alignItems(items, 'bottom');
    expect(items.map((i) => i.y)).toEqual([3, 5]);
    alignItems(items, 'right');
    expect(items.map((i) => i.x)).toEqual([11, 7]);
  });

  it('finds room for something as wide as the floor', () => {
    const { floor } = start();
    expect(freeSpot(floor, floor.width, 2).x).toBe(0);
  });
});
