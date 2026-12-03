// The Engines app (build plan, Milestone 1, step 6): one tab per engine definition, each a workspace
// (engines/workspace.ts) of full-width sections: definition, performance, console, log and benchmark. "New engine" adds a
// definition. Any number of engines run at once, each in its own tab: the browser engine and native KataGo on one or
// more bridges, for example.
//
// Definitions (name, weights, settings) are kept in this browser's localStorage until the materials kit exists
// (docs/OPEN-QUESTIONS.md, 22).
import { OpfsFileStore } from '@stonemind/files';
import { loadCatalog, walk } from '../files/catalog.js';
import { formatBytes, readWeightsHeader } from '../files/weights.js';
import { type EngineHostClient, hostClient } from './client.js';
import type { EngineStats } from './protocol.js';
import { DEFAULT_SETTINGS, type EngineDefinition, EngineWorkspace, parsePairingLink } from './workspace.js';

const STORAGE_KEY = 'stonemind.engines';
export const FIRST_ENGINE: EngineDefinition = { id: 'browser', name: 'Browser engine', kind: 'webgpu', weightsPath: '', humanWeightsPath: '', settings: DEFAULT_SETTINGS, bridgeUrl: '' };
const BRIDGE_ENGINE: Omit<EngineDefinition, 'id'> = { name: 'KataGo on this computer', kind: 'bridge', weightsPath: '', humanWeightsPath: '', settings: DEFAULT_SETTINGS, bridgeUrl: '' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function loadDefinitions(): EngineDefinition[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as EngineDefinition[] | null;
    if (Array.isArray(raw) && raw.length && raw.every((d) => typeof d?.id === 'string' && typeof d.name === 'string')) {
      return raw.map((d) => ({
        id: d.id,
        name: d.name,
        kind: d.kind === 'bridge' ? 'bridge' : 'webgpu',
        weightsPath: String(d.weightsPath ?? ''),
        humanWeightsPath: String(d.humanWeightsPath ?? ''),
        settings: String(d.settings ?? DEFAULT_SETTINGS),
        bridgeUrl: String(d.bridgeUrl ?? ''),
      }));
    }
  } catch {
    // Storage unavailable or unreadable: start with the one engine.
  }
  return [FIRST_ENGINE];
}

function saveDefinitions(defs: readonly EngineDefinition[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defs));
  } catch {
    // Not kept across visits where storage is unavailable.
  }
}

export class EnginesApp {
  readonly element = el('div', { className: 'engines' });
  #client: EngineHostClient | null = null;
  #defs = loadDefinitions();
  #workspaces = new Map<string, EngineWorkspace>();
  #selected = this.#defs[0]?.id ?? FIRST_ENGINE.id;
  #weights: { path: string; label: string; human: boolean }[] = [];
  #tabs = el('div', { className: 'eng-tabs' });
  #panel = el('div', { className: 'eng-panel' });

  #workspacesUsing: (engineId: string) => readonly string[];

  /** `workspacesUsing` lists this tab's workspaces that play an engine (none, when not given). */
  constructor(options: { readonly workspacesUsing?: (engineId: string) => readonly string[] } = {}) {
    this.#workspacesUsing = options.workspacesUsing ?? (() => []);
    this.#tabs.setAttribute('role', 'tablist');
    this.#tabs.setAttribute('aria-label', 'Engines');
    this.#panel.setAttribute('role', 'tabpanel');
    this.element.append(this.#tabs, this.#panel);
    this.#panel.append(el('p', { className: 'eng-muted' }, 'Connecting to the engine host…'));
    void this.#open();
  }

  async #open(): Promise<void> {
    try {
      const [client, store] = await Promise.all([hostClient(), OpfsFileStore.open()]);
      this.#client = client;
      const catalog = await loadCatalog(store);
      const files = (await walk(store)).filter((e) => e.kind === 'file');
      const weights = files
        .filter((e) => catalog.files[e.path]?.kind === 'weights' || (!catalog.files[e.path] && /\.(bin|txt)\.gz$/i.test(e.name)))
        .sort((a, b) => a.path.localeCompare(b.path));
      // Whether each is a human network, from the start of the file (a few kilobytes each).
      this.#weights = await Promise.all(weights.map(async (e) => ({
        path: e.path,
        label: `${e.path}${e.size ? ` (${formatBytes(e.size)})` : ''}`,
        human: await store.read(e.path).then((f) => readWeightsHeader(f)).then((h) => h.humanNetwork, () => false),
      })));
      client.addEventListener('status', () => {
        for (const w of this.#workspaces.values()) w.renderStatus();
        this.#renderTabs();
      });
      client.addEventListener('stats', (e) => {
        const d = (e as CustomEvent<{ engineId: string; stats: EngineStats }>).detail;
        this.#workspaces.get(d.engineId)?.addStats(d.stats);
      });
      this.select(this.#selected);
      this.#takePairingFromAddress();
    } catch (e) {
      this.#panel.replaceChildren(el('p', { className: 'eng-error' }, `Engines can’t reach the engine host: ${e instanceof Error ? e.message : String(e)}`));
    }
  }

  /**
   * The bridge's pairing link opens the app with the pairing in the address's fragment: it goes to the native KataGo
   * engine for that bridge's address, or else one not yet paired with a bridge, or else a new one; that engine is
   * shown, and the token is taken out of the address bar.
   */
  #takePairingFromAddress(): void {
    const link = location.href;
    const pairing = parsePairingLink(location.hash);
    if (!pairing) return;
    history.replaceState(null, '', location.pathname + location.search);
    const def = this.#defs.find((d) => d.kind === 'bridge' && d.bridgeUrl === pairing.url) ?? this.#bridgeDefinition((d) => !d.bridgeUrl);
    this.select(def.id);
    this.#workspaces.get(def.id)?.setPairing(pairing, link);
  }

  /** The first native KataGo engine (that `fits`, if given), or a new one, added to the tabs. */
  #bridgeDefinition(fits: (d: EngineDefinition) => boolean = () => true): EngineDefinition {
    const found = this.#defs.find((d) => d.kind === 'bridge' && fits(d));
    if (found) return found;
    let n = this.#defs.length + 1;
    while (this.#defs.some((d) => d.id === `engine-${n}`)) n++;
    const def = { ...BRIDGE_ENGINE, id: `engine-${n}` };
    this.#defs = [...this.#defs, def];
    saveDefinitions(this.#defs);
    return def;
  }

  #workspace(def: EngineDefinition): EngineWorkspace {
    let w = this.#workspaces.get(def.id);
    if (!w && this.#client) {
      w = new EngineWorkspace({
        client: this.#client,
        weights: () => this.#weights,
        changed: (d) => {
          this.#defs = this.#defs.map((x) => (x.id === d.id ? d : x));
          saveDefinitions(this.#defs);
          this.#renderTabs();
        },
        remove: (id) => this.remove(id),
        canRemove: () => this.#defs.length > 1,
        useBridge: () => this.select(this.#bridgeDefinition().id),
        workspacesUsing: (id) => this.#workspacesUsing(id),
      }, def);
      this.#workspaces.set(def.id, w);
    }
    return w as EngineWorkspace;
  }

  /** Shows an engine's tab. */
  select(id: string): void {
    const def = this.#defs.find((d) => d.id === id) ?? this.#defs[0];
    if (!def || !this.#client) return;
    this.#selected = def.id;
    const w = this.#workspace(def);
    this.#panel.replaceChildren(w.element);
    w.renderStatus();
    this.#panel.setAttribute('aria-labelledby', `eng-tab-${def.id}`);
    this.#renderTabs();
  }

  /** Adds an engine definition with KataGo's default settings and shows it. */
  add(): void {
    let n = this.#defs.length + 1;
    while (this.#defs.some((d) => d.id === `engine-${n}`)) n++;
    const def: EngineDefinition = { ...FIRST_ENGINE, id: `engine-${n}`, name: `Engine ${n}`, weightsPath: this.#defs.find((d) => d.id === this.#selected)?.weightsPath ?? '' };
    this.#defs = [...this.#defs, def];
    saveDefinitions(this.#defs);
    this.select(def.id);
  }

  /** Removes an engine definition (stopping it if it runs). The last one stays. */
  remove(id: string): void {
    if (this.#defs.length <= 1) return;
    if (this.#client?.engineStatus(id)?.state === 'running') this.#client.stop(id);
    this.#defs = this.#defs.filter((d) => d.id !== id);
    this.#workspaces.get(id)?.element.remove();
    this.#workspaces.delete(id);
    saveDefinitions(this.#defs);
    this.select(this.#defs[0]?.id ?? FIRST_ENGINE.id);
  }

  #renderTabs(): void {
    const tabs = this.#defs.map((d) => {
      const selected = d.id === this.#selected;
      const state = this.#client?.engineStatus(d.id)?.state;
      const tab = el('button', { type: 'button', className: 'eng-tab', id: `eng-tab-${d.id}`, tabIndex: selected ? 0 : -1 }, d.name, state === 'running' ? el('span', { className: 'eng-tab-state' }, ' · running') : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(selected));
      tab.addEventListener('click', () => this.select(d.id));
      tab.addEventListener('keydown', (e) => {
        const i = this.#defs.findIndex((x) => x.id === d.id);
        const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? this.#defs.length - 1 : null;
        if (to === null) return;
        e.preventDefault();
        const next = this.#defs[(to + this.#defs.length) % this.#defs.length];
        if (next) {
          this.select(next.id);
          this.#tabs.querySelector<HTMLElement>(`#eng-tab-${CSS.escape(next.id)}`)?.focus();
        }
      });
      return tab;
    });
    const add = el('button', { type: 'button', className: 'eng-add sm-btn' }, '+ New engine');
    add.addEventListener('click', () => this.add());
    this.#tabs.replaceChildren(...tabs, add);
  }
}
