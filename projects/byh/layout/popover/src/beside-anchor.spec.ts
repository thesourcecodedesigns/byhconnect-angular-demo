import { besideAnchor } from './beside-anchor';

const box = { width: 300, height: 200 };
const page = { width: 1000, height: 600 };
const at = (x: number, y: number, width = 40, height = 40) =>
  besideAnchor({ x, y, width, height }, box, page);

describe('besideAnchor', () => {
  it('goes right, or left where there is no room', () => {
    expect(at(100, 100)).toEqual({ x: 152, y: 100 });
    expect(at(900, 100)).toEqual({ x: 588, y: 100 });
  });

  it('goes below or above something wide', () => {
    expect(at(100, 100, 800)).toEqual({ x: 100, y: 152 });
    expect(at(100, 500, 800)).toEqual({ x: 100, y: 288 });
  });

  it('stays inside the window', () => {
    expect(at(100, 580).y).toBe(392);
    expect(at(100, -300).y).toBe(8);
    expect(at(0, 0, 1000, 600)).toEqual({ x: 692, y: 8 });
  });
});
