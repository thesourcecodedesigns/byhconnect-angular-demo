import type { Box, LayoutFloor, RowShape } from './format';
import { rowsOf } from './rows';

/** Where something is drawn: its top left corner before it is turned, and the degrees around its middle. */
export interface Place {
  x: number;
  y: number;
  turn: number;
}

export interface Placement {
  /** The height of the drawing. Curved rows need more than the plan. */
  height: number;
  /** Where a seat, or something else in the rows, is drawn. */
  seat: (box: Box) => Place;
  /** Landmarks are never turned. The ones behind the first row make room for the curve. */
  landmark: (box: Box) => Place;
}

/** The middle of the curve is this many plan widths in front of the plan. */
const CURVE = { gentle: 2, strong: 0.8 } as const;
/** How far the side blocks of angled rows turn to the stage. */
const ANGLE = (15 * Math.PI) / 180;

const straight = ({ x, y }: Box): Place => ({ x, y, turn: 0 });

/** How far from the middle of the plan the side blocks begin: at the aisles, or a quarter from each side. */
const foldOf = (floor: LayoutFloor): number => {
  const middle = floor.width / 2;
  const aisles = rowsOf(floor)
    .filter((r) => r.aisles === 2)
    .flatMap((r) =>
      r.seats.flatMap((s, i) => {
        const next = r.seats[i + 1];
        return next && next.x > s.x + s.w ? [Math.abs((s.x + s.w + next.x) / 2 - middle)] : [];
      }),
    );
  return aisles.length ? aisles.reduce((sum, a) => sum + a, 0) / aisles.length : floor.width / 4;
};

/** Moves the middle of a seat, from a plan with straight rows, to where the shape puts it. */
const bend = (
  floor: LayoutFloor,
  shape: Exclude<RowShape, 'straight'>,
): ((dx: number, y: number) => { dx: number; y: number; angle: number }) => {
  if (shape === 'angled') {
    const fold = foldOf(floor);
    return (dx, y) => {
      const beyond = Math.abs(dx) - fold;
      if (beyond <= 0) return { dx, y, angle: 0 };
      const side = Math.sign(dx);
      return {
        dx: side * (fold + beyond * Math.cos(ANGLE)),
        y: y - beyond * Math.sin(ANGLE),
        angle: -side * ANGLE,
      };
    };
  }
  // Every row is an arc around the same point, so rows stay one square apart and seats keep their distance.
  const front = CURVE[shape] * floor.width;
  return (dx, y) => {
    const radius = front + y;
    const angle = dx / radius;
    return { dx: radius * Math.sin(angle), y: radius * Math.cos(angle) - front, angle: -angle };
  };
};

/**
 * Where to draw what is on a floor. The plan itself always has straight rows, so dragging, checks and aisles
 * work the same for every shape.
 */
export const placementOf = (floor: LayoutFloor): Placement => {
  const shape = floor.rowShape ?? 'straight';
  const seats = floor.units.filter((u) => u.row);
  if (shape === 'straight' || !seats.length)
    return { height: floor.height, seat: straight, landmark: straight };

  const middle = floor.width / 2;
  const to = bend(floor, shape);
  // The ends come forward. The rows move back as far, so that they never reach the stage.
  const back = seats.reduce((most, s) => {
    const y = s.y + s.h / 2;
    return Math.max(most, y - to(s.x + s.w / 2 - middle, y).y);
  }, 0);
  const first = seats.reduce((least, s) => Math.min(least, s.y), Infinity);
  return {
    height: floor.height + back,
    seat: ({ x, y, w, h }) => {
      const p = to(x + w / 2 - middle, y + h / 2);
      return {
        x: middle + p.dx - w / 2,
        y: p.y + back - h / 2,
        turn: (p.angle * 180) / Math.PI,
      };
    },
    landmark: ({ x, y }) => ({ x, y: y < first ? y : y + back, turn: 0 }),
  };
};
