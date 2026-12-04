// A stand-in engine for the browser tests: it speaks KataGo's Analysis Engine protocol, in lines, without a network or a
// GPU, so the host's plumbing (tabs sharing one engine, replies reaching the right tab, a closed tab's queries stopped)
// can be tested in every browser. It is never offered to players. Its answers are fixed, not analysis:
// - an analysis query gets one final result per turn it asks for (`analyzeTurns`, else the last), with a single move
//   whose visits equal the query's `maxVisits`. The move is one a game can play: a pass after a pass, otherwise the
//   first point, row by row from the top left, that no stone or move in the query has taken (captures aren't
//   followed, so it never plays where a stone was). With `includeOwnership`, each stone in the query is owned by its
//   colour (White positive) and empty points by no one. With `includePolicy` and a rank (`humanSLProfile` in
//   `overrideSettings`), a human policy that gives the whole chance to the last free point, from the bottom right, so
//   a game against a rank plays there and not where the fake's own move is;
// - a query with `maxVisits` of 1,000,000 or more keeps searching until it is terminated, then ends with `noResults`;
// - `query_version`, `clear_cache` and `terminate` get KataGo's replies.
import type { EngineLines } from './host.js';

export const FAKE_VERSION = 'fake-for-tests';
export const ENDLESS_VISITS = 1_000_000;

type Stone = readonly [string, string];

interface Query {
  id?: string;
  action?: string;
  terminateId?: string;
  analyzeTurns?: number[];
  moves?: Stone[];
  initialStones?: Stone[];
  initialPlayer?: string;
  boardXSize?: number;
  boardYSize?: number;
  maxVisits?: number;
  includeOwnership?: boolean;
  includePolicy?: boolean;
  overrideSettings?: Record<string, unknown>;
}

const COLUMNS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';

// The fake's move at a turn of a query, whose turn it is, and its ownership.
function answer(q: Query, turn: number): { move: string; toPlay: string; ownership: number[]; humanPolicy: number[] } {
  const width = q.boardXSize ?? 19;
  const height = q.boardYSize ?? 19;
  const moves = (q.moves ?? []).slice(0, turn);
  const last = moves.at(-1);
  const toPlay = last ? (last[0] === 'B' ? 'W' : 'B') : (q.initialPlayer ?? 'B');
  const taken = new Map<string, string>();
  for (const [colour, at] of [...(q.initialStones ?? []), ...moves]) if (at !== 'pass') taken.set(at.toUpperCase(), colour);
  const name = (x: number, y: number) => `${COLUMNS[x] ?? '?'}${height - y}`;
  let move = 'pass';
  if (last?.[1] !== 'pass') {
    search: for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!taken.has(name(x, y))) {
          move = name(x, y);
          break search;
        }
      }
    }
  }
  const ownership: number[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) ownership.push({ W: 1, B: -1 }[taken.get(name(x, y)) ?? ''] ?? 0);
  // The human policy: -1 on a taken point, as KataGo marks an illegal move; 1 on the last free point; 0 elsewhere.
  const humanPolicy: number[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) humanPolicy.push(taken.has(name(x, y)) ? -1 : 0);
  const lastFree = humanPolicy.lastIndexOf(0);
  if (lastFree >= 0) humanPolicy[lastFree] = 1;
  humanPolicy.push(0);
  return { move, toPlay, ownership, humanPolicy };
}

export function fakeEngine(): EngineLines {
  let receiver: (line: string) => void = () => {};
  let closer: (reason: string) => void = () => {};
  let closed = false;
  const endless = new Map<string, number[]>();
  const out = (message: unknown) => queueMicrotask(() => !closed && receiver(JSON.stringify(message)));
  const final = (id: string, turnNumber: number, visits: number, q: Query) => {
    const { move, toPlay, ownership, humanPolicy } = answer(q, turnNumber);
    out({
      id, turnNumber, isDuringSearch: false,
      moveInfos: [{ move, visits, winrate: 0.5, scoreLead: 0, utility: 0, order: 0, playSelectionValue: visits, pv: [move] }],
      rootInfo: { visits, winrate: 0.5, scoreLead: 0, currentPlayer: toPlay },
      ...(q.includeOwnership ? { ownership } : {}),
      ...(q.includePolicy && q.overrideSettings?.['humanSLProfile'] ? { humanPolicy } : {}),
    });
  };
  return {
    send(line) {
      if (closed) return;
      const q = JSON.parse(line) as Query;
      const id = q.id ?? '';
      if (q.action === 'query_version') return out({ id, action: 'query_version', version: FAKE_VERSION, git_hash: '' });
      if (q.action === 'clear_cache') return out({ id, action: 'clear_cache' });
      if (q.action === 'terminate') {
        const turns = endless.get(q.terminateId ?? '');
        if (turns) {
          endless.delete(q.terminateId ?? '');
          for (const t of turns) out({ id: q.terminateId, turnNumber: t, isDuringSearch: false, noResults: true });
        }
        return out({ id, action: 'terminate', terminateId: q.terminateId });
      }
      if (q.action) return out({ id, error: `unknown action ${q.action}` });
      const turns = q.analyzeTurns ?? [q.moves?.length ?? 0];
      const visits = q.maxVisits ?? 500;
      if (visits >= ENDLESS_VISITS) return void endless.set(id, turns);
      for (const t of turns) final(id, t, visits, q);
    },
    onLine(r) {
      receiver = r;
    },
    onClose(r) {
      closer = r;
    },
    close() {
      if (closed) return;
      closed = true;
      closer('closed');
    },
  };
}
