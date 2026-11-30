/**
 * Who owns each point when a game is counted as it stands, as native KataGo's area count has it
 * (`Board::calculateArea` in `cpp/game/board.cpp`, used as a reference). It uses Benson's algorithm for unconditional
 * life (https://senseis.xmp.net/?BensonsAlgorithm):
 * - **Pass-alive groups:** a group is pass-alive when it has at least two vital regions, and those regions border only
 *   groups that are pass-alive too. A region is vital to a group when every empty point in it touches the group
 *   (every point, when multi-stone suicide is legal).
 * - **Small regions:** a region the pass-alive groups surround is theirs, the other colour's stones in it included, when
 *   it has at most one point that doesn't touch them. Those stones are dead whatever is played.
 * - **Empty regions:** an empty region bordered only by pass-alive groups is theirs. An empty region bordered only
 *   by one colour's stones, alive or not, is that colour's unless the other colour already claimed it.
 * - **Everything else:** every other stone counts for its own colour. Every other empty point is no one's.
 *
 * Every stone not claimed by the other colour is counted alive, so stones that are dead but could still fight need the
 * players to mark them.
 */
import type { Board, BoardRules, Color } from './board.js';

/** Each point's owner, row by row from the top. */
export function areaOwners(board: Board, rules: BoardRules): (Color | undefined)[] {
  const { width, height } = board;
  const n = width * height;
  const colour = new Array<Color | undefined>(n);
  for (let i = 0; i < n; i++) colour[i] = board.at({ x: i % width, y: Math.floor(i / width) });
  const neighbours = (i: number): number[] => {
    const out: number[] = [];
    const x = i % width;
    if (x > 0) out.push(i - 1);
    if (x < width - 1) out.push(i + 1);
    if (i >= width) out.push(i - width);
    if (i + width < n) out.push(i + width);
    return out;
  };
  const result = new Array<Color | undefined>(n).fill(undefined);
  for (const pla of ['B', 'W'] as const) markFor(pla, colour, neighbours, rules.multiStoneSuicide, result);
  // Whatever no one claimed keeps its own colour: stones count for themselves; empty points for no one.
  for (let i = 0; i < n; i++) if (result[i] === undefined) result[i] = colour[i];
  return result;
}

function markFor(
  pla: Color,
  colour: readonly (Color | undefined)[],
  neighbours: (i: number) => number[],
  multiStoneSuicide: boolean,
  result: (Color | undefined)[],
): void {
  const n = colour.length;
  const opp: Color = pla === 'B' ? 'W' : 'B';
  // The player's groups.
  const group = new Int32Array(n).fill(-1);
  const groups: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (colour[i] !== pla || group[i]! >= 0) continue;
    const id = groups.length;
    const stones: number[] = [];
    const stack = [i];
    group[i] = id;
    while (stack.length) {
      const j = stack.pop()!;
      stones.push(j);
      for (const k of neighbours(j)) if (colour[k] === pla && group[k]! < 0) (group[k] = id), stack.push(k);
    }
    groups.push(stones);
  }
  if (groups.length === 0) return;
  // Regions: the largest connected sets of empty points and the other colour's stones, each started from an empty point.
  const region = new Int32Array(n).fill(-1);
  const regions: { points: number[]; vital: number[]; internal: number; containsOpp: boolean; bordersDead: boolean }[] = [];
  const touching = (i: number): Set<number> => {
    const s = new Set<number>();
    for (const k of neighbours(i)) if (colour[k] === pla) s.add(group[k]!);
    return s;
  };
  for (let i = 0; i < n; i++) {
    if (colour[i] !== undefined || region[i]! >= 0) continue;
    const id = regions.length;
    let vital = [...touching(i)];
    const points: number[] = [];
    let internal = 0;
    let containsOpp = false;
    const queue = [i];
    region[i] = id;
    for (let q = 0; q < queue.length; q++) {
      const j = queue[q]!;
      points.push(j);
      const near = touching(j);
      // A group stays vital only if it touches every empty point (every point, with multi-stone suicide).
      if (vital.length && (multiStoneSuicide || colour[j] === undefined)) vital = vital.filter((g) => near.has(g));
      if (near.size === 0 && internal < 2) internal++;
      if (colour[j] === opp) containsOpp = true;
      for (const k of neighbours(j)) if (colour[k] !== pla && region[k]! < 0) (region[k] = id), queue.push(k);
    }
    regions.push({ points, vital, internal, containsOpp, bordersDead: false });
  }
  // Benson's iteration: a group with fewer than two vital regions isn't pass-alive, and the regions it borders stop
  // counting as vital for any group.
  const vitalCount = new Int32Array(groups.length);
  for (const r of regions) for (const g of r.vital) vitalCount[g]!++;
  const killed = new Uint8Array(groups.length);
  for (let changed = true; changed; ) {
    changed = false;
    for (let g = 0; g < groups.length; g++) {
      if (killed[g] || vitalCount[g]! >= 2) continue;
      killed[g] = 1;
      changed = true;
      for (const s of groups[g]!) {
        for (const k of neighbours(s)) {
          const r = region[k]!;
          if (r < 0 || colour[k] === pla) continue;
          const reg = regions[r]!;
          if (reg.bordersDead) continue;
          reg.bordersDead = true;
          for (const v of reg.vital) vitalCount[v]!--;
        }
      }
    }
  }
  for (let g = 0; g < groups.length; g++) if (!killed[g]) for (const s of groups[g]!) result[s] = pla;
  for (const r of regions) {
    const passAliveTerritory = !r.bordersDead && (r.internal <= 1 || !r.containsOpp);
    if (passAliveTerritory) {
      for (const p of r.points) result[p] = pla;
    } else if (!r.containsOpp) {
      for (const p of r.points) if (result[p] === undefined) result[p] = pla;
    }
  }
}
