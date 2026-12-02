// A panel in a tab of its own (build plan, Milestone 5, step 8): the link between a workspace, in the app's tab, and
// its panels in tabs of their own, over one BroadcastChannel. Free of the DOM, so it is tested in node.
//
// - **The app's tab** (`PanelTabs`, the desk's) keeps each workspace's session, as ever. When a panel's tab joins, the
//   desk shows a note in the panel's place, and sends the tab the workspace's state: its game session as JSON (the
//   session kit's `toJSON`), its engine, whether analysis is held back, and its name; and again after every change.
// - **A panel's tab** (`PanelMirror`) keeps a copy of that session (the session kit's `adopt`), which its panel uses as
//   it would the workspace's. What changes there (a move chosen, a note written) goes back as the copy's JSON, which
//   the workspace's session adopts. What the panel draws on a goban (the analysis's moves, the territory, a note's
//   point) is drawn on the workspace's goban, and a stone chosen there for the territory's count comes back.
// - **Edits in flight:** a tab numbers its edits, and each state the desk sends says the last edit it has taken from
//   each tab (`acks`). A tab takes no state that is behind its own edits, so a state sent before an edit arrived never
//   undoes it. Edits made in two tabs at the same moment: the one the desk takes last wins (OPEN-QUESTIONS §57).
// - **Leaving:** a panel's tab leaving (closed, or reloaded) says so, and the desk puts the panel back. The app's tab
//   leaving says so too; when it is back it says hello, and the panels' tabs join again.
// - **The desk's id** is kept in the app tab's sessionStorage: the same after a reload of that tab, another in another.
import type { Point } from '@stonemind/goban';
import type { Candidate } from '@stonemind/goban/view';
import { GameSession, type SavedSession } from '@stonemind/session';
import type { PanelSource } from '../panels/make.js';
import type { TerritoryView } from '../panels/territory.js';
import type { GobanType } from '../workspaces/presets.js';

/** The BroadcastChannel's name. */
export const CHANNEL = 'stonemind.panel-tabs';

/** Why a panel's tab has nothing to follow now. */
export type GoneWhy =
  /** The player brought the panel back to its workspace. */
  | 'back'
  /** The panel was closed in its workspace. */
  | 'closed'
  /** Its workspace was closed. */
  | 'workspace'
  /** Its workspace hasn't got the panel, or isn't open in the app's tab that opened it. */
  | 'missing';

/** A workspace as the desk sends it to its panels' tabs. */
export interface WorkspaceState {
  readonly type: GobanType;
  readonly name: string;
  /** Which game session it is, so a tab knows a new game from a change to the same one; null before there is one. */
  readonly game: number | null;
  readonly session: SavedSession | null;
  readonly hold: boolean;
  readonly engineId: string | null;
  readonly engineText: string | null;
}

/** The territory as a tab sends it: whether stones can be chosen, rather than what to call. */
interface TerritoryDrawn {
  readonly ownership?: readonly number[];
  readonly dead?: readonly Point[];
  readonly pick: boolean;
}

type ToTabs =
  | { kind: 'hello' }
  | { kind: 'away' }
  | { kind: 'state'; workspace: string; state: WorkspaceState; acks: Record<string, number> }
  | { kind: 'pick'; workspace: string; tab: string; point: Point }
  | { kind: 'gone'; workspace: string; panel: string | null; why: GoneWhy };

type ToDesk =
  | { kind: 'join'; workspace: string; panel: string; tab: string; edit: number }
  | { kind: 'leave'; workspace: string; panel: string; tab: string }
  | { kind: 'edit'; workspace: string; tab: string; edit: number; game: number; session: SavedSession }
  | { kind: 'candidates'; workspace: string; tab: string; candidates: readonly Candidate[] | null }
  | { kind: 'territory'; workspace: string; tab: string; view: TerritoryDrawn | null }
  | { kind: 'mark'; workspace: string; tab: string; point: Point | null };

/** What the link sends on: a BroadcastChannel, or a stand-in. */
export interface Port {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
}

/** A message for this desk, as sent: every message names its desk. */
function forDesk(data: unknown, desk: string): { kind: string } | null {
  if (typeof data !== 'object' || data === null) return null;
  const m = data as { kind?: unknown; desk?: unknown };
  return typeof m.kind === 'string' && m.desk === desk ? (m as { kind: string }) : null;
}

/** What each panel draws on its workspace's goban, cleared when it leaves. */
function clearDrawn(session: PanelSource, panel: string): void {
  if (panel === 'analysis') session.showCandidates?.(null);
  if (panel === 'territory') session.showTerritory?.(null);
  if (panel === 'notes') session.markPoint?.(null);
}

/** The desk's id for this tab of the app: kept across reloads of the tab, and new in another tab. */
export function deskId(): string {
  const key = 'stonemind.desk';
  try {
    const kept = sessionStorage.getItem(key);
    if (kept) return kept;
    const id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// ------------------------------------------------------------------ the app's tab

/** A workspace as the desk lends it to the link. */
export interface LinkedWorkspace {
  readonly session: PanelSource & { readonly name: string };
  readonly type: GobanType;
  /** Whether its layout has this panel. */
  has(panel: string): boolean;
}

export interface TabsHost {
  /** An open workspace, by id. */
  workspace(id: string): LinkedWorkspace | null;
  /** A panel's first tab has joined: the desk shows a note in its place. */
  joined(workspace: string, panel: string): void;
  /** A panel's last tab has left: the desk puts it back. */
  left(workspace: string, panel: string): void;
}

export class PanelTabs {
  readonly desk: string;
  #port: Port;
  #host: TabsHost;
  /** Each panel's tab, by its id: its workspace and panel. */
  #tabs = new Map<string, { workspace: string; panel: string }>();
  /** The last edit taken from each tab. */
  #acks = new Map<string, number>();
  /** The workspaces with panels in tabs, and how to stop listening to them. */
  #watched = new Map<string, () => void>();
  #queued = new Set<string>();
  #games = new WeakMap<GameSession, number>();
  #nextGame = 1;

  constructor(port: Port, host: TabsHost, desk: string) {
    this.#port = port;
    this.#host = host;
    this.desk = desk;
    port.addEventListener('message', this.#message);
  }

  /** The address of a panel's tab, from the app's page. */
  url(workspace: string, panel: string, type: GobanType): string {
    const q = new URLSearchParams({ desk: this.desk, workspace, panel, type });
    return `tab/?${q}`;
  }

  /** Whether a panel of a workspace is in a tab of its own. */
  inTab(workspace: string, panel: string): boolean {
    for (const t of this.#tabs.values()) if (t.workspace === workspace && t.panel === panel) return true;
    return false;
  }

  /** The app's tab is here (again): panels' tabs join. */
  hello(): void {
    this.#post({ kind: 'hello' });
  }

  /** The app's tab is going (closed or reloaded). */
  away(): void {
    this.#post({ kind: 'away' });
  }

  /**
   * A panel has gone from its workspace (closed there, or brought back), or the whole workspace (`panel` null): its tabs
   * are told, and forgotten, and what they drew on the goban is cleared.
   */
  gone(workspace: string, panel: string | null, why: GoneWhy): void {
    const session = this.#host.workspace(workspace)?.session;
    for (const [tab, t] of [...this.#tabs]) {
      if (t.workspace !== workspace || (panel !== null && t.panel !== panel)) continue;
      this.#tabs.delete(tab);
      this.#acks.delete(tab);
      if (session) clearDrawn(session, t.panel);
    }
    this.#post({ kind: 'gone', workspace, panel, why });
    this.#unwatchIfDone(workspace);
  }

  dispose(): void {
    this.#port.removeEventListener('message', this.#message);
    for (const off of this.#watched.values()) off();
    this.#watched.clear();
  }

  #post(m: ToTabs): void {
    this.#port.postMessage({ ...m, desk: this.desk });
  }

  #message = (e: MessageEvent): void => {
    const m = forDesk(e.data, this.desk) as ToDesk | null;
    if (!m) return;
    try {
      this.#take(m);
    } catch (err) {
      console.warn('A message from a panel’s tab couldn’t be used', err);
    }
  };

  #take(m: ToDesk): void {
    switch (m.kind) {
      case 'join': {
        const w = this.#host.workspace(m.workspace);
        if (!w || !w.has(m.panel)) {
          this.#post({ kind: 'gone', workspace: m.workspace, panel: m.panel, why: 'missing' });
          return;
        }
        const first = !this.inTab(m.workspace, m.panel);
        this.#tabs.set(m.tab, { workspace: m.workspace, panel: m.panel });
        // Edits the tab made while the desk was away are its own: the desk's state stands.
        this.#acks.set(m.tab, m.edit);
        this.#watch(m.workspace);
        if (first) this.#host.joined(m.workspace, m.panel);
        this.#queue(m.workspace);
        return;
      }
      case 'leave': {
        const t = this.#tabs.get(m.tab);
        if (!t) return;
        this.#tabs.delete(m.tab);
        this.#acks.delete(m.tab);
        if (!this.inTab(t.workspace, t.panel)) {
          const session = this.#host.workspace(t.workspace)?.session;
          if (session) clearDrawn(session, t.panel);
          this.#host.left(t.workspace, t.panel);
        }
        this.#unwatchIfDone(t.workspace);
        return;
      }
      case 'edit': {
        if (this.#tabs.get(m.tab)?.workspace !== m.workspace) return;
        const s = this.#host.workspace(m.workspace)?.session.gameSession;
        // An edit to a game the workspace no longer shows is let go.
        if (s && this.#game(s) === m.game) s.adopt(m.session);
        this.#acks.set(m.tab, m.edit);
        this.#queue(m.workspace);
        return;
      }
      case 'candidates':
      case 'territory':
      case 'mark': {
        if (this.#tabs.get(m.tab)?.workspace !== m.workspace) return;
        const session = this.#host.workspace(m.workspace)?.session;
        if (!session) return;
        if (m.kind === 'candidates') session.showCandidates?.(m.candidates);
        else if (m.kind === 'mark') session.markPoint?.(m.point);
        else session.showTerritory?.(m.view && this.#territory(m.workspace, m.tab, m.view));
        return;
      }
    }
  }

  /** The territory as the workspace's goban draws it: a stone chosen there goes back to the tab. */
  #territory(workspace: string, tab: string, v: TerritoryDrawn): TerritoryView {
    return {
      ...(v.ownership ? { ownership: v.ownership } : {}),
      ...(v.dead ? { dead: v.dead } : {}),
      ...(v.pick ? { pick: (point: Point) => this.#post({ kind: 'pick', workspace, tab, point }) } : {}),
    };
  }

  #game(s: GameSession): number {
    let n = this.#games.get(s);
    if (n === undefined) {
      n = this.#nextGame++;
      this.#games.set(s, n);
    }
    return n;
  }

  /** Listens to a workspace and its game session, and sends its state after each change. */
  #watch(workspace: string): void {
    if (this.#watched.has(workspace)) return;
    const w = this.#host.workspace(workspace);
    if (!w) return;
    const queue = () => this.#queue(workspace);
    const events = ['tree', 'current', 'edited', 'hold'];
    let game: GameSession | null = null;
    const bind = () => {
      const next = w.session.gameSession;
      if (next === game) return;
      for (const t of events) game?.removeEventListener(t, queue);
      game = next;
      for (const t of events) game?.addEventListener(t, queue);
    };
    const changed = () => {
      bind();
      queue();
    };
    bind();
    w.session.addEventListener('change', changed);
    this.#watched.set(workspace, () => {
      w.session.removeEventListener('change', changed);
      for (const t of events) game?.removeEventListener(t, queue);
    });
  }

  #unwatchIfDone(workspace: string): void {
    for (const t of this.#tabs.values()) if (t.workspace === workspace) return;
    this.#watched.get(workspace)?.();
    this.#watched.delete(workspace);
  }

  /** Sends a workspace's state once, after the changes made together. */
  #queue(workspace: string): void {
    if (this.#queued.has(workspace)) return;
    this.#queued.add(workspace);
    queueMicrotask(() => {
      this.#queued.delete(workspace);
      this.#send(workspace);
    });
  }

  #send(workspace: string): void {
    const w = this.#host.workspace(workspace);
    if (!w || !this.#watched.has(workspace)) return;
    const s = w.session.gameSession;
    const state: WorkspaceState = {
      type: w.type,
      name: w.session.name,
      game: s ? this.#game(s) : null,
      session: s ? s.toJSON() : null,
      hold: s?.holdAnalysis ?? false,
      engineId: w.session.engineId,
      engineText: w.session.engineText,
    };
    const acks: Record<string, number> = {};
    for (const [tab, t] of this.#tabs) if (t.workspace === workspace) acks[tab] = this.#acks.get(tab) ?? 0;
    this.#post({ kind: 'state', workspace, state, acks });
  }
}

// ------------------------------------------------------------------ a panel's tab

export interface MirrorIds {
  readonly desk: string;
  readonly workspace: string;
  readonly panel: string;
  /** This tab's own id. */
  readonly tab: string;
}

/** Where a panel's tab is with its workspace. */
export type MirrorStatus = 'joining' | 'linked' | 'away' | 'gone';

/**
 * A panel's tab's copy of its workspace: the source its panel works on, as a workspace's session is. `change` follows
 * when its game, engine or name may have changed, as a workspace's session says; `status` when `status` changes.
 */
export class PanelMirror extends EventTarget implements PanelSource {
  readonly ids: MirrorIds;
  #port: Port;
  #state: WorkspaceState | null = null;
  #session: GameSession | null = null;
  #game: number | null = null;
  /** The number of the last edit sent. */
  #sent = 0;
  /** Taking the desk's state: the copy's events that follow aren't edits. */
  #applying = false;
  #pending = false;
  #pick: ((point: Point) => void) | null = null;
  #status: MirrorStatus = 'joining';
  #why: GoneWhy | null = null;

  constructor(port: Port, ids: MirrorIds) {
    super();
    this.#port = port;
    this.ids = ids;
    port.addEventListener('message', this.#message);
  }

  get gameSession(): GameSession | null {
    return this.#session;
  }

  get engineId(): string | null {
    return this.#state?.engineId ?? null;
  }

  get engineText(): string | null {
    return this.#state?.engineText ?? null;
  }

  /** The workspace's name, once known. */
  get name(): string | null {
    return this.#state?.name ?? null;
  }

  get status(): MirrorStatus {
    return this.#status;
  }

  /** Why the panel has nothing to follow, once `status` is 'gone'. */
  get why(): GoneWhy | null {
    return this.#why;
  }

  /** Asks the desk for its workspace's state, and to show a note in the panel's place. */
  join(): void {
    if (this.#status !== 'gone') this.#post({ kind: 'join', panel: this.ids.panel, edit: this.#sent });
  }

  /** The tab is going: the desk puts the panel back. */
  leave(): void {
    if (this.#status !== 'gone') this.#post({ kind: 'leave', panel: this.ids.panel });
  }

  dispose(): void {
    this.#port.removeEventListener('message', this.#message);
    this.#setSession(null);
  }

  showCandidates(candidates: readonly Candidate[] | null): void {
    this.#post({ kind: 'candidates', candidates });
  }

  showTerritory(view: TerritoryView | null): void {
    this.#pick = view?.pick ?? null;
    this.#post({
      kind: 'territory',
      view: view && { ...(view.ownership ? { ownership: view.ownership } : {}), ...(view.dead ? { dead: view.dead } : {}), pick: !!view.pick },
    });
  }

  markPoint(point: Point | null): void {
    this.#post({ kind: 'mark', point });
  }

  #post(m: DistributiveOmit<ToDesk, 'workspace' | 'tab'>): void {
    this.#port.postMessage({ ...m, desk: this.ids.desk, workspace: this.ids.workspace, tab: this.ids.tab });
  }

  #setStatus(status: MirrorStatus): void {
    if (status === this.#status) return;
    this.#status = status;
    this.dispatchEvent(new Event('status'));
  }

  #message = (e: MessageEvent): void => {
    const m = forDesk(e.data, this.ids.desk) as ToTabs | null;
    if (!m || this.#status === 'gone') return;
    try {
      this.#take(m);
    } catch (err) {
      console.warn('A message from StoneMind’s tab couldn’t be used', err);
    }
  };

  #take(m: ToTabs): void {
    switch (m.kind) {
      case 'hello':
        this.join();
        return;
      case 'away':
        this.#setStatus('away');
        return;
      case 'state':
        if (m.workspace === this.ids.workspace) this.#apply(m.state, m.acks);
        return;
      case 'pick':
        if (m.workspace === this.ids.workspace && m.tab === this.ids.tab) this.#pick?.(m.point);
        return;
      case 'gone':
        if (m.workspace !== this.ids.workspace || (m.panel !== null && m.panel !== this.ids.panel)) return;
        this.#why = m.why;
        this.#setStatus('gone');
        return;
    }
  }

  #apply(state: WorkspaceState, acks: Record<string, number>): void {
    // Behind this tab's own edits: a later state will have them.
    if ((acks[this.ids.tab] ?? 0) < this.#sent) return;
    const was = this.#state;
    this.#state = state;
    let changed = !was || was.name !== state.name || was.engineId !== state.engineId || was.engineText !== state.engineText;
    if (state.game === null || state.session === null) {
      if (this.#session) {
        this.#setSession(null);
        changed = true;
      }
    } else if (state.game !== this.#game || !this.#session) {
      const s = GameSession.restore(state.session);
      s.holdAnalysis = state.hold;
      this.#game = state.game;
      this.#setSession(s);
      changed = true;
    } else {
      this.#applying = true;
      try {
        this.#session.adopt(state.session);
        this.#session.holdAnalysis = state.hold;
      } finally {
        this.#applying = false;
      }
    }
    this.#setStatus('linked');
    if (changed) this.dispatchEvent(new Event('change'));
  }

  #setSession(s: GameSession | null): void {
    for (const t of ['tree', 'current']) this.#session?.removeEventListener(t, this.#edited);
    this.#session = s;
    if (!s) this.#game = null;
    for (const t of ['tree', 'current']) s?.addEventListener(t, this.#edited);
  }

  /** The panel changed the copy: it goes to the desk, once for the changes made together. */
  #edited = (): void => {
    if (this.#applying || this.#pending) return;
    this.#pending = true;
    queueMicrotask(() => {
      this.#pending = false;
      const s = this.#session;
      if (!s || this.#game === null || this.#status === 'gone') return;
      this.#post({ kind: 'edit', edit: ++this.#sent, game: this.#game, session: s.toJSON() });
    });
  };
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
