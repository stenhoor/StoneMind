// A panel in a tab of its own (src/tab/link.ts), on the built module: the desk's side and a tab's side over a message
// bus the test delivers by hand, so the order messages cross in is chosen. Joining, the game kept in step both ways, an
// edit not undone by a state sent before it arrived, what the panel draws on the goban and a stone chosen there,
// leaving, the panel gone from its workspace, the app's tab away and back, and a new game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '@stonemind/session';
import { parseSgf, writeSgf } from '@stonemind/sgf';
import { PanelMirror, PanelTabs } from '../dist/js/tab/link.js';

const GAME = '(;GM[1]FF[4]SZ[9]KM[6.5];B[cc];W[gg];B[cg])';
const session = (sgf = GAME) => new GameSession(parseSgf(sgf).trees[0]);
const sgf = (s) => writeSgf([s.root]);
const route = (s) => s.index.route(s.current);

/** Ports on one bus: what one posts, the others get, when the test delivers it, as a BroadcastChannel would. */
class Bus {
  queue = [];
  ports = [];
  port() {
    const listeners = new Set();
    const port = {
      postMessage: (data) => this.queue.push({ from: port, data: structuredClone(data) }),
      addEventListener: (_type, l) => listeners.add(l),
      removeEventListener: (_type, l) => listeners.delete(l),
      deliver: (data) => {
        for (const l of [...listeners]) l({ data });
      },
    };
    this.ports.push(port);
    return port;
  }
  /** Lets the microtasks that send run, so what they send is queued. */
  async settle() {
    await new Promise((r) => setImmediate(r));
  }
  /** Delivers the next message queued. */
  async one() {
    await this.settle();
    const m = this.queue.shift();
    if (m) for (const p of this.ports) if (p !== m.from) p.deliver(m.data);
    await this.settle();
    return m?.data;
  }
  /** Delivers until nothing more is sent. */
  async all() {
    await this.settle();
    while (this.queue.length) await this.one();
  }
}

/** A workspace's session, as the desk has it, recording what panels draw on its goban. */
class Workspace extends EventTarget {
  name = 'Review: game.sgf';
  engineId = 'browser';
  engineText = 'Browser engine';
  drawn = { candidates: [], territory: [], mark: [] };
  constructor(game) {
    super();
    this.gameSession = game;
  }
  showCandidates(c) {
    this.drawn.candidates.push(c);
  }
  showTerritory(v) {
    this.drawn.territory.push(v);
  }
  markPoint(p) {
    this.drawn.mark.push(p);
  }
}

/** A desk with one workspace, w1, whose layout has `panels`, and a tab of one of its panels. */
function setup({ panels = ['tree', 'notes', 'analysis', 'territory'], panel = 'tree' } = {}) {
  const bus = new Bus();
  const ws = new Workspace(session());
  const calls = [];
  const host = {
    workspace: (id) => (id === 'w1' ? { session: ws, type: 'review', has: (p) => panels.includes(p) } : null),
    joined: (w, p) => calls.push(`joined ${w} ${p}`),
    left: (w, p) => calls.push(`left ${w} ${p}`),
  };
  const desk = new PanelTabs(bus.port(), host, 'd1');
  const tab = new PanelMirror(bus.port(), { desk: 'd1', workspace: 'w1', panel, tab: 't1' });
  const changes = [];
  tab.addEventListener('change', () => changes.push(tab.status));
  return { bus, ws, desk, tab, calls, changes };
}

test('joining: the desk is told once, and the tab gets a copy of the game, its engine and its name', async () => {
  const { bus, ws, desk, tab, calls, changes } = setup();
  assert.equal(desk.url('w1', 'tree', 'review'), 'tab/?desk=d1&workspace=w1&panel=tree&type=review');
  ws.gameSession.toEnd();
  assert.equal(tab.status, 'joining');
  tab.join();
  await bus.all();
  assert.deepEqual(calls, ['joined w1 tree']);
  assert.equal(desk.inTab('w1', 'tree'), true);
  assert.equal(desk.inTab('w1', 'notes'), false);
  assert.equal(tab.status, 'linked');
  assert.deepEqual(changes, ['linked']);
  assert.notEqual(tab.gameSession, ws.gameSession);
  assert.equal(sgf(tab.gameSession), sgf(ws.gameSession));
  assert.deepEqual(route(tab.gameSession), [0, 0, 0]);
  assert.equal(tab.engineId, 'browser');
  assert.equal(tab.engineText, 'Browser engine');
  assert.equal(tab.name, 'Review: game.sgf');
  // Joining again (after the app's tab says hello) isn't a second panel.
  tab.join();
  await bus.all();
  assert.deepEqual(calls, ['joined w1 tree']);
});

test('the game in step both ways: the node shown and edits, with unsaved edits; analysis held back', async () => {
  const { bus, ws, tab } = setup();
  tab.join();
  await bus.all();
  const game = ws.gameSession;
  // In the workspace: another node, a move played (an edit), analysis held.
  game.forward();
  await bus.all();
  assert.deepEqual(route(tab.gameSession), [0]);
  game.play({ x: 4, y: 4 });
  game.holdAnalysis = true;
  await bus.all();
  assert.equal(sgf(tab.gameSession), sgf(game));
  assert.deepEqual(route(tab.gameSession), [0, 1]);
  assert.equal(tab.gameSession.edited, true);
  assert.equal(tab.gameSession.holdAnalysis, true);
  // In the tab: a node chosen, then a note written.
  tab.gameSession.toEnd();
  await bus.all();
  assert.deepEqual(route(game), [0, 1]);
  tab.gameSession.go(tab.gameSession.index.root);
  tab.gameSession.setComment('Good shape');
  await bus.all();
  assert.equal(game.comment(game.index.root), 'Good shape');
  assert.deepEqual(route(game), []);
  // Saved in the workspace: the tab's copy has no unsaved edits either.
  game.markSaved();
  await bus.all();
  assert.equal(tab.gameSession.edited, false);
});

test('edits in flight: a state the desk sent before the tab’s edit arrived doesn’t undo it', async () => {
  const { bus, ws, tab } = setup();
  tab.join();
  await bus.all();
  const game = ws.gameSession;
  // The tab writes a note while, in the workspace, another node is shown: the desk's state crosses the tab's edit.
  tab.gameSession.setComment('Mine');
  game.forward();
  await bus.settle();
  const order = bus.queue.map((m) => m.data.kind);
  assert.deepEqual(order, ['edit', 'state']);
  // The state first: behind the tab's edit, so the tab keeps its note.
  bus.queue.reverse();
  assert.equal((await bus.one()).kind, 'state');
  assert.equal(tab.gameSession.comment(tab.gameSession.index.root), 'Mine');
  assert.deepEqual(route(tab.gameSession), []);
  // Then the edit: the desk takes it, and its next state has both.
  await bus.all();
  assert.equal(game.comment(game.index.root), 'Mine');
  assert.equal(sgf(tab.gameSession), sgf(game));
  assert.deepEqual(route(tab.gameSession), route(game));
});

test('what the panel draws goes on the workspace’s goban; a stone chosen there comes back; leaving clears it', async () => {
  const { bus, ws, tab, calls } = setup({ panel: 'territory' });
  tab.join();
  await bus.all();
  const picked = [];
  tab.showTerritory({ ownership: [1, -1], dead: [{ x: 2, y: 2 }], pick: (p) => picked.push(p) });
  await bus.all();
  const view = ws.drawn.territory.at(-1);
  assert.deepEqual(view.ownership, [1, -1]);
  assert.deepEqual(view.dead, [{ x: 2, y: 2 }]);
  view.pick({ x: 2, y: 2 });
  await bus.all();
  assert.deepEqual(picked, [{ x: 2, y: 2 }]);
  // Without a pick, the goban's stones aren't chosen.
  tab.showTerritory({ ownership: [0, 0] });
  await bus.all();
  assert.equal('pick' in ws.drawn.territory.at(-1), false);
  tab.showCandidates([{ point: { x: 1, y: 1 }, text: '52%' }]);
  tab.markPoint({ x: 3, y: 3 });
  await bus.all();
  assert.deepEqual(ws.drawn.candidates.at(-1), [{ point: { x: 1, y: 1 }, text: '52%' }]);
  assert.deepEqual(ws.drawn.mark.at(-1), { x: 3, y: 3 });
  // The tab closes: the territory it drew is cleared, and the desk puts the panel back.
  tab.leave();
  await bus.all();
  assert.equal(ws.drawn.territory.at(-1), null);
  assert.deepEqual(calls, ['joined w1 territory', 'left w1 territory']);
  // Nothing from a tab that has left is drawn.
  tab.showCandidates(null);
  const before = ws.drawn.candidates.length;
  await bus.all();
  assert.equal(ws.drawn.candidates.length, before);
});

test('gone: the panel brought back or closed in its workspace, the workspace closed, or a panel it hasn’t got', async () => {
  for (const [panel, gone] of [['notes', 'back'], ['notes', 'closed'], [null, 'workspace']]) {
    const { bus, ws, desk, tab } = setup({ panel: 'notes' });
    tab.join();
    await bus.all();
    desk.gone('w1', panel, gone);
    await bus.all();
    assert.equal(tab.status, 'gone');
    assert.equal(tab.why, gone);
    assert.equal(desk.inTab('w1', 'notes'), false);
    assert.equal(ws.drawn.mark.at(-1), null, 'the point the note marked is cleared');
    // An edit in the tab now goes nowhere.
    tab.gameSession.setComment('Lost');
    await bus.all();
    assert.equal(ws.gameSession.comment(), '');
  }
  // Another panel's going leaves this tab be.
  const { bus, desk, tab } = setup();
  tab.join();
  await bus.all();
  desk.gone('w1', 'notes', 'closed');
  await bus.all();
  assert.equal(tab.status, 'linked');
  // A panel the workspace hasn't got.
  const missing = setup({ panels: ['tree'], panel: 'analysis' });
  missing.tab.join();
  await missing.bus.all();
  assert.equal(missing.tab.status, 'gone');
  assert.equal(missing.tab.why, 'missing');
  assert.deepEqual(missing.calls, []);
});

test('the app’s tab reloaded: the tab waits, then joins the new page and takes the workspace’s state', async () => {
  const { bus, ws, desk, tab, calls } = setup();
  tab.join();
  await bus.all();
  desk.away();
  desk.dispose();
  await bus.all();
  assert.equal(tab.status, 'away');
  // An edit while the app's tab is away is lost with it: the workspace's state, as it was saved, stands.
  tab.gameSession.setComment('Unseen');
  await bus.all();
  ws.gameSession.toEnd();
  const host = {
    workspace: (id) => (id === 'w1' ? { session: ws, type: 'review', has: () => true } : null),
    joined: (w, p) => calls.push(`joined again ${w} ${p}`),
    left: () => {},
  };
  const reloaded = new PanelTabs(bus.port(), host, 'd1');
  reloaded.hello();
  await bus.all();
  assert.equal(tab.status, 'linked');
  assert.equal(tab.gameSession.comment(tab.gameSession.index.root), '');
  assert.deepEqual(route(tab.gameSession), [0, 0, 0]);
  assert.deepEqual(calls, ['joined w1 tree', 'joined again w1 tree']);
});

test('a new game in the workspace: the tab makes a new copy, and says its game has changed', async () => {
  const { bus, ws, tab, changes } = setup();
  tab.join();
  await bus.all();
  const first = tab.gameSession;
  ws.gameSession = session('(;SZ[9];B[ee])');
  ws.dispatchEvent(new Event('change'));
  await bus.all();
  assert.notEqual(tab.gameSession, first);
  assert.equal(sgf(tab.gameSession), sgf(ws.gameSession));
  assert.equal(changes.length, 2);
  // No game: none in the tab either.
  ws.gameSession = null;
  ws.dispatchEvent(new Event('change'));
  await bus.all();
  assert.equal(tab.gameSession, null);
});
