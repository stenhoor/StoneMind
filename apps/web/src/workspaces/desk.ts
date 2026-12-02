// The desk's workspaces (build plan, Milestone 4, step 3; design doc, "Workspaces"): each a goban type's session (Play,
// or Review from Milestone 5, step 2) in
// the workspace kit's tiles, side by side in a strip the player scrolls through, numbered for the keys 1 to 9. The
// Workspaces bar lists them; the Layouts bar has the shown one's presets, Reset splits and its engine. They are saved as
// they change, and come back on the next visit. Each keeps a layout for each device profile it is shown in (step 4):
// when the profile changes, it goes back to its layout there, or takes that profile's preset. Each optional panel's Move
// menu opens it in a tab of its own (Milestone 5, step 8; tab/link.ts): a note takes its place in the workspace until
// the tab closes, and the panel comes back.
import { OpfsFileStore } from '@stonemind/files';
import { type Preset, type Profile, type Workspace, addPanel, defaultPreset, focusTile, openWorkspace, panels, presetsOf, resetSplits, savePreset, tileOf, usePreset } from '@stonemind/workspace';
import { freshPresetName, newPresetId } from './edit.js';
// Loading the view defines <sm-tiles>.
import '@stonemind/workspace/view';
import type { SmTiles, TilesChangeDetail } from '@stonemind/workspace/view';
import type { Keymap } from '../frame/keys.js';
import { PlaySession } from '../play/app.js';
import type { Point } from '@stonemind/goban';
import type { Candidate } from '@stonemind/goban/view';
import type { RunningEngine } from '../engines/running.js';
import { type MadePanel, makePanel } from '../panels/make.js';
import type { TerritoryView } from '../panels/territory.js';
import type { GameSession } from '@stonemind/session';
import { ProblemsSession } from '../problems/app.js';
import { ReviewSession } from '../review/app.js';
import { CHANNEL, PanelTabs, type TabsHost, deskId } from '../tab/link.js';
import { type GobanType, OPTIONAL_PANELS, type OptionalPanelName, PANELS, type PanelName, isOptionalPanel, startingPresets } from './presets.js';
import { PresetStore } from './store.js';
import { type SavedDesk, WORKSPACES_PATH, freshWorkspaceId, readDesk, writeDesk } from './saved.js';

/** What the desk needs of a goban type's session: its two panels, its name, and what it saves. */
export interface WorkspaceSession extends EventTarget {
  /** The goban panel. */
  readonly board: HTMLElement;
  /** The game panel. */
  readonly panel: HTMLElement;
  readonly name: string;
  /** Its game, for the panels; null before there is one. A `change` event follows when it may have changed. */
  readonly gameSession: GameSession | null;
  /** The engine it plays or analyses with, if any. */
  readonly engineId: string | null;
  /** That engine as the Layouts bar names it, or null with none. */
  readonly engineText: string | null;
  /** Why closing the workspace asks first, if it does. */
  readonly closeWarning: string | null;
  /** The session as JSON data, to save between visits. */
  snapshot(): unknown;
  dispose(): void;
  /** Marks a point on its goban for a panel (a note's chip), or clears it with null. */
  markPoint?(point: Point | null): void;
  /** Draws the territory panel's ownership and dead stones on its goban, or clears them with null. */
  showTerritory?(view: TerritoryView | null): void;
  /** Draws the analysis panel's suggested moves on its goban, or clears them with null. */
  showCandidates?(candidates: readonly Candidate[] | null): void;
  /** The engines it can analyse with, where the player chooses one on the Layouts bar. */
  engines?(): readonly RunningEngine[];
  chooseEngine?(id: string): void;
  /** Does what the player's key does, if it is one of its keys; true if it was. */
  key?(e: KeyboardEvent): boolean;
  /** The player's keys have changed (buttons name them). */
  keysChanged?(): void;
}

export interface DeskOptions {
  readonly openEngines: () => void;
  readonly openFiles: () => void;
  /** The player's keys now. */
  readonly keys: () => Keymap;
  /** Called when the workspaces, or the one shown, change: the frame updates its bars and menus. */
  readonly changed: () => void;
  /** The device profile now, as the frame shows it. */
  readonly profile: () => Profile;
}

interface Entry {
  workspace: Workspace;
  /** The profile `workspace` is laid out for. */
  profile: Profile;
  /** Its layouts in the other profiles it has been shown in. */
  layouts: Partial<Record<Profile, Workspace>>;
  readonly session: WorkspaceSession;
  readonly page: HTMLElement;
  readonly tiles: SmTiles;
  /** Its optional panels, which watch its game, let go when it closes; one in a tab of its own isn't here. */
  readonly panels: Map<OptionalPanelName, MadePanel>;
}

/** How long after a change the workspaces are saved: changes closer together are saved once. */
const SAVE_DELAY = 200;

/** A workspace's goban type. */
const typeOf = (e: { workspace: Workspace }): GobanType => (e.workspace.type === 'review' || e.workspace.type === 'problems' ? e.workspace.type : 'play');

/** What the goban type's own panel is called: the game panel, or in Problems the problem panel. */
const gamePanelLabel = (type: string): string => (type === 'problems' ? 'Problem' : PANELS.game);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export class Desk {
  /** The strip of workspaces, one page each. */
  readonly strip = el('div', { className: 'desk-strip' });
  #options: DeskOptions;
  #entries: Entry[] = [];
  #current: string | null = null;
  /** Every profile's presets, shared with the Layouts app. */
  readonly presets = new PresetStore();
  #saveTimer: ReturnType<typeof setTimeout> | null = null;
  #saving: Promise<void> = Promise.resolve();
  #store: OpfsFileStore | null = null;
  /** What the file holds, as far as this page knows: an unchanged desk isn't written again. */
  #written: string | null = null;
  /** The workspace whose closing asks first, in the Workspaces bar. */
  #confirmClose: string | null = null;
  /** What Save as preset last did, on the Layouts bar. */
  #layoutsNote = '';
  #loaded = false;
  /** Problems reading what was saved, to say once. */
  problems: string[] = [];
  /** The panels in tabs of their own; none where the browser can't link tabs. */
  #tabs: PanelTabs | null = null;

  constructor(options: DeskOptions) {
    this.#options = options;
    if (typeof BroadcastChannel !== 'undefined') {
      const host: TabsHost = {
        workspace: (id) => {
          const e = this.#entries.find((x) => x.workspace.id === id);
          return e ? { session: e.session, type: typeOf(e), has: (panel) => panels(e.workspace.layout).includes(panel) } : null;
        },
        joined: (id, panel) => this.#toTab(id, panel),
        left: (id, panel) => this.#backFromTab(id, panel),
      };
      this.#tabs = new PanelTabs(new BroadcastChannel(CHANNEL), host, deskId());
    }
    this.presets.addEventListener('change', () => {
      if (this.#loaded) this.#options.changed();
    });
    // Scrolling the strip shows another workspace: the one most in view becomes the current one.
    let settle: ReturnType<typeof setTimeout> | null = null;
    this.strip.addEventListener('scroll', () => {
      if (settle) clearTimeout(settle);
      settle = setTimeout(() => {
        const i = Math.round(this.strip.scrollLeft / Math.max(1, this.strip.clientWidth));
        const id = this.#entries[i]?.workspace.id;
        if (id && id !== this.#current) this.#show(id, false);
      }, 120);
    });
  }

  /** Reads the saved presets and workspaces. The desk is empty until then, and stays empty if there are none. */
  async load(): Promise<void> {
    try {
      const store = await OpfsFileStore.open();
      const text = async (path: string) => ((await store.stat(path))?.kind === 'file' ? (await store.read(path)).text() : null);
      await this.presets.load(store);
      this.#store = store;
      const saved = await text(WORKSPACES_PATH);
      if (saved !== null) {
        const read = readDesk(saved);
        this.problems.push(...read.problems.map((x) => `Workspaces: ${x}`));
        for (const w of read.desk.workspaces) this.#add(w.workspace, w.data, w.profile ?? this.#profile(), w.layouts ?? {});
        this.#current = read.desk.current;
      }
    } catch (e) {
      this.problems.push(`The saved workspaces couldn’t be read: ${e instanceof Error ? e.message : String(e)}`);
    }
    this.#loaded = true;
    // Saved in another profile than the one now: each takes its layout for this one.
    this.profileChanged();
    this.#layoutPages();
    if (this.#current) this.#show(this.#current, false);
    this.#options.changed();
    // Panels in tabs of their own, open before this page was, join again.
    this.#tabs?.hello();
  }

  /** The page is going (closed or reloaded): panels in tabs of their own wait for it. */
  leaving(): void {
    this.#tabs?.away();
  }

  /** The page is back from the browser's cache: panels in tabs of their own join again. */
  back(): void {
    this.#tabs?.hello();
  }

  get count(): number {
    return this.#entries.length;
  }

  get current(): Entry | undefined {
    return this.#entries.find((e) => e.workspace.id === this.#current);
  }

  /** The workspaces in this tab playing an engine: "1 · You vs Browser engine". */
  workspacesUsing(engineId: string): string[] {
    return this.#entries.flatMap((e, i) => (e.session.engineId === engineId ? [`${i + 1} · ${e.workspace.name}`] : []));
  }

  #profile(): Profile {
    return this.#options.profile();
  }

  // ------------------------------------------------------------- opening, showing, closing

  #add(workspace: Workspace, data: unknown, profile: Profile, layouts: Partial<Record<Profile, Workspace>>): Entry {
    const session: WorkspaceSession =
      workspace.type === 'review'
        ? new ReviewSession({ openFiles: this.#options.openFiles, keys: this.#options.keys }, data)
        : workspace.type === 'problems'
          ? new ProblemsSession({ openFiles: this.#options.openFiles }, data)
          : new PlaySession({ openEngines: this.#options.openEngines }, data);
    const tiles = document.createElement('sm-tiles');
    tiles.setPanel('goban', session.board, PANELS.goban);
    tiles.setPanel('game', session.panel, gamePanelLabel(workspace.type));
    const page = el('section', { className: 'desk-workspace' }, tiles);
    const entry: Entry = { workspace: { ...workspace, name: session.name }, profile, layouts, session, page, tiles, panels: new Map() };
    // The optional panels (Milestone 5, step 3): the player adds them from the Apps bar, or a preset names them, and
    // closes them: the game tree (step 4), the notes (step 5), the analysis (step 6) and the territory (step 7).
    for (const name of OPTIONAL_PANELS) this.#makePanel(entry, name);
    // A saved layout naming a panel the app no longer has keeps working: the panel's tab says so.
    for (const p of panels(workspace.layout)) if (!(p in PANELS)) tiles.setPanel(p, el('p', { className: 'sm-secondary' }, `“${p}” isn’t a panel of this version.`), p);
    tiles.workspace = entry.workspace;
    tiles.addEventListener('tiles-change', (e) => {
      entry.workspace = (e as CustomEvent<TilesChangeDetail>).detail.workspace;
      for (const name of OPTIONAL_PANELS) {
        if (panels(entry.workspace.layout).includes(name)) continue;
        const panel = entry.panels.get(name);
        // Closed: the notes typed are written, the analysis stops, and what it drew leaves the board.
        if (panel) panel.leave?.();
        else {
          // Closed while in a tab of its own (its note closed): the tab is told, and the panel is back for next time.
          this.#tabs?.gone(entry.workspace.id, name, 'closed');
          this.#makePanel(entry, name);
        }
      }
      this.#changed();
    });
    session.addEventListener('change', () => {
      if (entry.workspace.name !== session.name) {
        entry.workspace = { ...entry.workspace, name: session.name };
        tiles.workspace = entry.workspace;
      }
      this.#changed();
    });
    this.#entries.push(entry);
    return entry;
  }

  /**
   * Opens a new workspace of a goban type with the profile's default preset for it, and shows it. Review opens the
   * game at `path` if one is given, and otherwise lists Files' games to choose from; Problems opens the problem file or
   * folder at `path`, or lists Files' problems.
   */
  open(type: GobanType, path?: string): void {
    const profile = this.#profile();
    const id = freshWorkspaceId(this.#entries.map((e) => e.workspace.id));
    const fresh = openWorkspace(id, type === 'play' ? 'New game' : type === 'review' ? 'Review' : 'Problems', this.#presetFor(profile, type));
    // The game panel's tile is the one in use, so an added panel joins it rather than covering the board.
    const game = tileOf(fresh.layout, 'game');
    const entry = this.#add(game ? focusTile(fresh, game.id) : fresh, null, profile, {});
    this.#layoutPages();
    this.#show(entry.workspace.id, true);
    if ((entry.session instanceof ReviewSession || entry.session instanceof ProblemsSession) && path) void entry.session.open(path);
    else {
      // The first control the player can see: Review's panel has controls hidden until a game is open.
      const controls = [...entry.page.querySelectorAll<HTMLElement>('.play select, .play input, .review button, .problems button')];
      controls.find((c) => !c.closest('[hidden]'))?.focus();
    }
  }

  /**
   * Adds an optional panel to the shown workspace, as a tab of its focused tile, and shows it; a panel already there is
   * shown. Its tab takes the focus. False with no workspace.
   */
  addPanel(name: PanelName): boolean {
    const entry = this.current;
    if (!entry) return false;
    // A tile of its own, never the goban's (Interface Design, decided 2026-12-01); a phone's one tile takes a tab.
    entry.workspace = addPanel(entry.workspace, name, { keepClear: ['goban'], ownTile: entry.profile !== 'mobile' });
    entry.tiles.workspace = entry.workspace;
    this.#changed();
    entry.tiles.querySelector<HTMLElement>(`[role="tab"][data-panel="${name}"]`)?.focus();
    return true;
  }

  /** The player's keys have changed. */
  keysChanged(): void {
    for (const e of this.#entries) e.session.keysChanged?.();
  }

  /** The shown workspace does what the player's key does, if it is one of its keys; true if it was. */
  key(e: KeyboardEvent): boolean {
    return this.current?.session.key?.(e) ?? false;
  }

  /** Shows a workspace by its number (1 for the first). */
  showNumber(n: number): boolean {
    const id = this.#entries[n - 1]?.workspace.id;
    if (!id) return false;
    this.#show(id, true);
    return true;
  }

  #show(id: string, scroll: boolean): void {
    this.#current = id;
    this.#confirmClose = null;
    const at = this.#entries.findIndex((e) => e.workspace.id === id);
    for (const [i, e] of this.#entries.entries()) {
      e.page.inert = i !== at;
    }
    if (scroll) this.strip.scrollTo({ left: at * this.strip.clientWidth, behavior: 'instant' });
    this.#changed();
  }

  // ------------------------------------------------------------- panels in tabs of their own

  /** Makes one of a workspace's optional panels and puts it in its place, with its Move menu's "Open in a new tab". */
  #makePanel(entry: Entry, name: OptionalPanelName): void {
    const panel = makePanel(name, typeOf(entry), entry.session);
    entry.panels.set(name, panel);
    const actions = this.#tabs ? [{ label: 'Open in a new tab', run: () => this.#openTab(entry, name) }] : [];
    entry.tiles.setPanel(name, panel.element, PANELS[name], { closable: true, actions });
  }

  /** Opens a panel in a tab of its own. Its note takes its place when the tab has joined. */
  #openTab(entry: Entry, name: OptionalPanelName): void {
    if (this.#tabs) window.open(this.#tabs.url(entry.workspace.id, name, typeOf(entry)), '_blank');
  }

  /** A panel's tab has joined: the workspace's own panel goes, and a note takes its place. */
  #toTab(id: string, name: string): void {
    const entry = this.#entries.find((e) => e.workspace.id === id);
    const panel = isOptionalPanel(name) ? entry?.panels.get(name) : undefined;
    if (!entry || !panel || !isOptionalPanel(name)) return;
    panel.leave?.();
    panel.dispose();
    entry.panels.delete(name);
    const back = el('button', { type: 'button', className: 'sm-btn', textContent: `Bring ${PANELS[name]} back here` });
    back.addEventListener('click', () => {
      this.#tabs?.gone(id, name, 'back');
      this.#makePanel(entry, name);
      entry.tiles.querySelector<HTMLElement>(`[role="tab"][data-panel="${name}"]`)?.focus();
    });
    const note = el('div', { className: 'desk-panel-away' }, el('p', { className: 'sm-secondary' }, `${PANELS[name]} is open in a tab of its own.`), back);
    entry.tiles.setPanel(name, note, PANELS[name], { closable: true });
  }

  /** A panel's tab has closed: the panel is back in its workspace. */
  #backFromTab(id: string, name: string): void {
    const entry = this.#entries.find((e) => e.workspace.id === id);
    if (entry && isOptionalPanel(name) && !entry.panels.has(name)) this.#makePanel(entry, name);
  }

  /** Closes a workspace; its game, if any, is let go, and its panels in tabs of their own are told. */
  close(id: string): void {
    const at = this.#entries.findIndex((e) => e.workspace.id === id);
    const entry = this.#entries[at];
    if (!entry) return;
    this.#tabs?.gone(id, null, 'workspace');
    for (const p of entry.panels.values()) p.dispose();
    entry.session.dispose();
    entry.page.remove();
    this.#entries.splice(at, 1);
    this.#confirmClose = null;
    const next = this.#entries[Math.min(at, this.#entries.length - 1)];
    this.#current = next?.workspace.id ?? null;
    this.#layoutPages();
    if (next) this.#show(next.workspace.id, true);
    else this.#changed();
  }

  /** Puts the pages in the strip in order, each the strip's full size. */
  #layoutPages(): void {
    const pages = this.#entries.map((e) => e.page);
    if (pages.some((p, i) => this.strip.children[i] !== p) || this.strip.children.length !== pages.length) this.strip.replaceChildren(...pages);
    for (const [i, e] of this.#entries.entries()) e.page.setAttribute('aria-label', `Workspace ${i + 1}: ${e.workspace.name}`);
  }

  // ------------------------------------------------------------- layouts

  /** A profile's preset for a goban type: the one with this id if the profile has it, else the type's default. */
  #presetFor(profile: Profile, type: string, id?: string): Preset {
    const set = this.presets.get(profile);
    return presetsOf(set, type).find((p) => p.id === id) ?? defaultPreset(set, type) ?? defaultPreset(startingPresets(profile), type)!;
  }

  /**
   * The device profile has changed (or may have): each workspace laid out for another profile keeps that layout for
   * when the profile changes back, and takes its layout for this profile, or this profile's preset.
   */
  profileChanged(): void {
    const profile = this.#profile();
    let changed = false;
    for (const e of this.#entries) {
      if (e.profile === profile) continue;
      const { [profile]: kept, ...others } = e.layouts;
      e.layouts = { ...others, [e.profile]: e.workspace };
      const next = kept ?? usePreset(e.workspace, this.#presetFor(profile, e.workspace.type, e.workspace.preset));
      e.workspace = { ...next, name: e.workspace.name };
      e.profile = profile;
      e.tiles.workspace = e.workspace;
      changed = true;
    }
    if (changed) this.#changed();
    else if (this.#loaded) this.#options.changed();
  }

  #usePreset(presetId: string): void {
    const entry = this.current;
    const preset = entry && presetsOf(this.presets.get(this.#profile()), entry.workspace.type).find((p) => p.id === presetId);
    if (!entry || !preset) return;
    entry.workspace = usePreset(entry.workspace, preset);
    entry.tiles.workspace = entry.workspace;
    this.#changed();
  }

  /**
   * Save as preset (Milestone 5, step 5b): the shown workspace's arrangement becomes a new preset of its type, which the
   * workspace then follows. Its name can be changed in the Layouts app.
   */
  async #saveAsPreset(): Promise<void> {
    const entry = this.current;
    if (!entry) return;
    const set = this.presets.get(this.#profile());
    const preset: Preset = { id: newPresetId(set), name: freshPresetName(set), type: entry.workspace.type, layout: entry.workspace.layout };
    const saved = savePreset(set, preset);
    if (!saved.ok) return;
    try {
      await this.presets.set(saved.set);
    } catch (e) {
      this.#layoutsNote = `The preset couldn’t be saved: ${e instanceof Error ? e.message : String(e)}`;
      this.#changed();
      return;
    }
    entry.workspace = { ...entry.workspace, preset: preset.id };
    entry.tiles.workspace = entry.workspace;
    this.#layoutsNote = `Saved as “${preset.name}”. The Layouts app can rename it.`;
    this.#changed();
  }

  #resetSplits(): void {
    const entry = this.current;
    const preset = entry && presetsOf(this.presets.get(this.#profile()), entry.workspace.type).find((p) => p.id === entry.workspace.preset);
    if (!entry || !preset) return;
    entry.workspace = resetSplits(entry.workspace, preset);
    entry.tiles.workspace = entry.workspace;
    this.#changed();
  }

  // ------------------------------------------------------------- saving

  #changed(): void {
    if (!this.#loaded) return;
    this.#layoutPages();
    this.#options.changed();
    // Saved at most once a delay: changes in between go into that save, and a steady stream of them still saves.
    if (this.#saveTimer) return;
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      this.#saving = this.#saving.then(() => this.#save());
    }, SAVE_DELAY);
  }

  async #save(): Promise<void> {
    const desk: SavedDesk = {
      version: 1,
      workspaces: this.#entries.map((e) => ({ workspace: e.workspace, data: e.session.snapshot(), profile: e.profile, layouts: e.layouts })),
      current: this.#current,
    };
    const text = writeDesk(desk);
    if (text === this.#written) return;
    try {
      this.#store ??= await OpfsFileStore.open();
      await this.#store.write(WORKSPACES_PATH, text);
      this.#written = text;
    } catch (e) {
      // Storage may be unavailable (a private window in some browsers): the workspaces still work for this visit.
      console.warn('The workspaces couldn’t be saved', e);
    }
  }

  // ------------------------------------------------------------- the bars

  /** The Workspaces bar: a numbered card for each workspace, with its close button, and New workspace. */
  renderWorkspacesBar(host: HTMLElement, openApps: () => void): void {
    const all = [...this.presets.problems, ...this.problems];
    const problems = all.length ? [el('p', { className: 'ws-problems' }, `Some saved workspaces or layouts couldn’t be read, and were left out: ${all.join('; ')}`)] : [];
    if (!this.#entries.length) {
      host.replaceChildren(el('p', { className: 'sm-secondary' }, 'No workspaces are open. Open Play, Review or Problems from the Apps bar.'), ...problems);
      return;
    }
    const list = el('ol', { className: 'ws-cards' });
    for (const [i, e] of this.#entries.entries()) {
      const n = i + 1;
      const name = e.workspace.name;
      if (this.#confirmClose === e.workspace.id) {
        const yes = el('button', { type: 'button', className: 'sm-btn sm-btn--primary', textContent: 'Close' });
        yes.addEventListener('click', () => this.close(e.workspace.id));
        const no = el('button', { type: 'button', className: 'sm-btn', textContent: 'Keep it' });
        no.addEventListener('click', () => {
          this.#confirmClose = null;
          this.#options.changed();
        });
        list.append(el('li', { className: 'ws-card is-confirming' }, el('span', { className: 'ws-confirm' }, `Close ${n}, ${name}? ${e.session.closeWarning ?? ''}`.trim()), yes, no));
        queueMicrotask(() => no.focus());
        continue;
      }
      const card = el('button', { type: 'button', className: 'ws-card-show' }, el('span', { className: 'ws-number' }, String(n)), el('span', { className: 'ws-name' }, name));
      card.setAttribute('aria-label', `Workspace ${n}: ${name}`);
      card.title = `Workspace ${n} (key ${n})`;
      if (e.workspace.id === this.#current) card.setAttribute('aria-current', 'true');
      card.addEventListener('click', () => this.#show(e.workspace.id, true));
      const close = el('button', { type: 'button', className: 'sm-btn sm-icon-btn ws-close', title: `Close workspace ${n}` });
      close.setAttribute('aria-label', `Close workspace ${n}, ${name}`);
      close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      close.addEventListener('click', () => {
        if (e.session.closeWarning) {
          this.#confirmClose = e.workspace.id;
          this.#options.changed();
        } else this.close(e.workspace.id);
      });
      list.append(el('li', { className: 'ws-card' }, card, close));
    }
    const add = el('button', { type: 'button', className: 'sm-btn', textContent: 'New workspace' });
    add.addEventListener('click', openApps);
    host.replaceChildren(list, add, ...problems);
  }

  /** The Layouts bar: the shown workspace's presets, Reset splits, and its engine. */
  renderLayoutsBar(host: HTMLElement): void {
    const entry = this.current;
    if (!entry) {
      host.replaceChildren(el('p', { className: 'sm-secondary' }, 'Layouts belong to a workspace, and none is open.'));
      return;
    }
    const presets = presetsOf(this.presets.get(this.#profile()), entry.workspace.type);
    const group = el('div', { className: 'sm-segmented' });
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Layout');
    for (const p of presets) {
      const b = el('button', { type: 'button', textContent: p.name });
      b.setAttribute('aria-pressed', String(p.id === entry.workspace.preset));
      b.addEventListener('click', () => this.#usePreset(p.id));
      group.append(b);
    }
    // Reset splits needs the workspace's preset, which the player may have deleted.
    const reset = el('button', { type: 'button', className: 'sm-btn', textContent: 'Reset splits', disabled: !presets.some((p) => p.id === entry.workspace.preset) });
    reset.addEventListener('click', () => this.#resetSplits());
    const save = el('button', { type: 'button', className: 'sm-btn', textContent: 'Save as preset' });
    save.title = 'Keep this workspace’s arrangement of panels as a new preset';
    save.addEventListener('click', () => void this.#saveAsPreset());
    const note = el('p', { className: 'sm-secondary layouts-note', textContent: this.#layoutsNote });
    note.setAttribute('role', 'status');
    host.replaceChildren(
      el('span', { className: 'sm-label' }, 'Layout'),
      group,
      reset,
      save,
      note,
      ...this.#engineControl(entry.session),
    );
  }

  /**
   * The workspace's engine on the Layouts bar: Review's is chosen from the engines running (step 6); Play's is the one
   * its game is against, chosen in its new-game form, and is named only.
   */
  #engineControl(session: WorkspaceSession): HTMLElement[] {
    if (session.engines && session.chooseEngine) {
      const choose = session.chooseEngine.bind(session);
      const running = session.engines();
      const id = session.engineId;
      const select = el('select', { id: 'layouts-engine' });
      for (const e of running) select.append(el('option', { value: e.id, textContent: e.name, selected: e.id === id }));
      // A chosen engine that isn't running stays chosen, and says so.
      if (id && !running.some((e) => e.id === id)) select.append(el('option', { value: id, textContent: `${session.engineText} (not running)`, selected: true }));
      if (!select.options.length) select.append(el('option', { value: '', textContent: 'No engine running' }));
      select.disabled = !running.length;
      select.addEventListener('change', () => choose(select.value));
      const label = el('label', { className: 'sm-label', htmlFor: 'layouts-engine', textContent: 'Engine' });
      return [el('span', { className: 'layouts-engine' }, label, ' ', select)];
    }
    return session.engineText === null ? [] : [el('span', { className: 'layouts-engine' }, el('span', { className: 'sm-label' }, 'Engine'), ' ', session.engineText)];
  }

  /** Waits for any save in progress (for a page about to go). */
  async flush(): Promise<void> {
    if (this.#saveTimer) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
      this.#saving = this.#saving.then(() => this.#save());
    }
    await this.#saving;
  }
}
