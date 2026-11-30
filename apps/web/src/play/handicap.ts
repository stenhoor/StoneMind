// The standard handicap placements, as KataGo's `PlayUtils::placeFixedHandicap` places them (KataGo 1.18,
// cpp/program/playutils.cpp), used as a reference: the corner star points first, then the sides, then the centre. Points
// are counted from the top left, as KataGo's are.
import type { Point } from '@stonemind/goban';

/** The most handicap stones a board takes: none below 7×7, 4 on boards with an even side or a side of 7, else 9. */
export function maxHandicap(width: number, height: number): number {
  if (width < 7 || height < 7) return 0;
  if (width % 2 === 0 || height % 2 === 0 || width <= 7 || height <= 7) return 4;
  return 9;
}

/** The points of a handicap of 2 to 9 stones. A handicap the board can't take is a RangeError, as in KataGo. */
export function handicapPoints(width: number, height: number, stones: number): Point[] {
  if (!Number.isInteger(stones) || stones < 2 || stones > 9) throw new RangeError(`A handicap is 2 to 9 stones, not ${stones}`);
  if (stones > maxHandicap(width, height)) {
    throw new RangeError(`A ${width}×${height} board takes a handicap of at most ${maxHandicap(width, height)} stones`);
  }
  // Each axis: the near corner line, the far one, and the middle.
  const lines = (n: number): [number, number, number] => (n <= 12 ? [2, n - 3, Math.floor(n / 2)] : [3, n - 4, Math.floor(n / 2)]);
  const xs = lines(width);
  const ys = lines(height);
  const at = (xi: 0 | 1 | 2, yi: 0 | 1 | 2): Point => ({ x: xs[xi], y: ys[yi] });
  const order: Point[] = [at(0, 1), at(1, 0), at(0, 0), at(1, 1)];
  if (stones === 5 || stones === 7 || stones === 9) {
    const sides = stones === 5 ? [] : stones === 7 ? [at(0, 2), at(1, 2)] : [at(0, 2), at(1, 2), at(2, 0), at(2, 1)];
    return [...order.slice(0, 4), ...sides, at(2, 2)];
  }
  if (stones === 6) return [...order, at(0, 2), at(1, 2)];
  if (stones === 8) return [...order, at(0, 2), at(1, 2), at(2, 0), at(2, 1)];
  return order.slice(0, stones);
}
