// The Layouts app (Milestone 4 plan, step 4; design doc, "Tiling" and "Device profiles"): each profile's presets for
// each goban type, edited as a diagram. The diagram is the workspace kit's own <sm-tiles>, holding a label for each
// panel, so the player drags its splits and picks its tabs as in a workspace. Choose a tile, then split it right or
// below with a panel, add a panel as a tab, or remove it. Presets can be made, renamed, deleted and made the default,
// and every profile's presets exported to one file and imported back.
import { downloadBlob } from '@stonemind/files';
import {
  PROFILES,
  type Edited,
  type Preset,
  type PresetSet,
  type Profile,
  type Side,
  type Workspace,
  defaultPreset,
  deletePreset,
  find,
  presetsOf,
  removePanel,
  removeTile,
  savePreset,
  setDefault,
  tiles,
} from '@stonemind/workspace';
import '@stonemind/workspace/view';
import type { TilesChangeDetail } from '@stonemind/workspace/view';
import { freshPresetName, newPresetId, splitChoices, splitWith, tabChoices, tabWith } from './edit.js';
import { PANELS, type PanelName } from './presets.js';
import type { PresetStore } from './store.js';

const PROFILE_LABELS: Readonly<Record<Profile, string>> = { mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop' };

/** The goban types with presets, and what the editor calls them. */
const TYPES = [{ id: 'play', name: 'Play' }, { id: 'review', name: 'Review' }, { id: 'problems', name: 'Problems' }] as const;

const PANEL_NOTES: Readonly<Record<PanelName, string>> = {
  goban: 'The board.',
  game: 'The players, whose turn it is, and the game’s buttons; in Problems, the problem and its buttons.',
  tree: 'The game’s moves and variations. Not built yet.',
  analysis: 'The engine’s analysis of the move shown. Not built yet.',
  notes: 'Notes on the move shown. Not built yet.',
  territory: 'The engine’s view of who owns each point. Not built yet.',
};

type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'dataset'>>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const REFUSED: Readonly<Record<string, string>> = {
  'last-tile': 'A preset keeps at least one tile.',
  'last-of-type': 'A goban type keeps at least one preset.',
  'mobile-one-tile': 'On Mobile a preset is one tile.',
};

export class LayoutsApp {
  readonly element = el('div', { className: 'layouts-app' });
  #store: PresetStore;
  #profile: Profile;
  #type: string = TYPES[0].id;
  #presetId: string | null = null;
  /** The tile chosen in the diagram. */
  #tile: string | null = null;
  #message = '';
  #confirm: 'delete' | { readonly import: readonly PresetSet[]; readonly problems: readonly string[] } | null = null;
  #preview = document.createElement('sm-tiles');
  // The parts drawn again on a change. The preview stays where it is, so a click in it is never cut short by a redraw.
  #head = el('div', { className: 'lay-header' });
  #side = el('nav', { className: 'lay-side' });
  #props = el('div', { className: 'lay-props' });
  #tools = el('div', { className: 'lay-tools-host' });
  #diagram = el('div', { className: 'lay-diagram', role: 'group' }, this.#preview);
  /**
   * The import's file picker, kept for the app's life and read on `change` alone: the file kit's `pickFiles` settles on
   * the first of `change` and `cancel`, and Firefox under Playwright fires `cancel` and then `change` for one pick.
   */
  #picker = el('input', { type: 'file', accept: '.json,application/json', hidden: true });

  constructor(store: PresetStore, profile: () => Profile) {
    this.#store = store;
    this.#profile = profile();
    for (const [name, label] of Object.entries(PANELS)) {
      this.#preview.setPanel(name, el('div', { className: 'lay-panel' }, el('strong', {}, label), el('span', { className: 'sm-secondary' }, PANEL_NOTES[name as PanelName])), label);
    }
    this.#preview.addEventListener('tiles-change', (e) => {
      const { workspace, cause } = (e as CustomEvent<TilesChangeDetail>).detail;
      this.#tile = workspace.focus;
      // A dragged split or a tab shown is the preset's; maximising is only a look.
      if (cause === 'ratio' || cause === 'tab') void this.#save(workspace.layout);
      else this.#render();
    });
    store.addEventListener('change', () => this.#render());
    this.#picker.addEventListener('change', () => {
      const file = this.#picker.files?.[0];
      this.#picker.value = '';
      if (file) void this.#import(file);
    });
    this.element.append(this.#picker, this.#head, el('div', { className: 'lay-main' }, this.#side, el('section', { className: 'lay-edit' }, this.#props, this.#tools, this.#diagram)));
    this.#render();
  }

  // ------------------------------------------------------------- state

  #set(): PresetSet {
    return this.#store.get(this.#profile);
  }

  #preset(): Preset | undefined {
    const list = presetsOf(this.#set(), this.#type);
    return list.find((p) => p.id === this.#presetId) ?? defaultPreset(this.#set(), this.#type);
  }

  async #write(set: PresetSet, message = ''): Promise<void> {
    this.#message = message;
    try {
      await this.#store.set(set);
    } catch (e) {
      this.#message = `The layouts couldn’t be saved: ${e instanceof Error ? e.message : String(e)}`;
      this.#render();
    }
  }

  /** Saves the chosen preset with a new layout. */
  async #save(layout: Preset['layout']): Promise<void> {
    const preset = this.#preset();
    if (!preset) return;
    const saved = savePreset(this.#set(), { ...preset, layout });
    if (saved.ok) await this.#write(saved.set);
    else {
      this.#message = REFUSED[saved.reason] ?? saved.reason;
      this.#render();
    }
  }

  #edit(edited: Edited, tile?: string): void {
    if (!edited.ok) {
      this.#message = REFUSED[edited.reason] ?? edited.reason;
      this.#render();
      return;
    }
    if (tile !== undefined) this.#tile = tile;
    void this.#save(edited.layout);
  }

  // ------------------------------------------------------------- drawing

  #render(): void {
    const set = this.#set();
    const preset = this.#preset();
    this.#presetId = preset?.id ?? null;
    if (preset && (!this.#tile || find(preset.layout, this.#tile)?.kind !== 'tile')) this.#tile = tiles(preset.layout)[0]?.id ?? null;
    const focused = document.activeElement instanceof HTMLElement && this.element.contains(document.activeElement) ? document.activeElement.dataset['key'] : undefined;

    this.#header();
    this.#presetList(set);
    this.#diagram.hidden = !preset;
    if (preset) this.#editor(set, preset);
    else {
      this.#props.replaceChildren(el('p', {}, 'This type has no presets.'));
      this.#tools.replaceChildren();
    }
    if (focused) this.element.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus();
  }

  #header(): void {
    const profiles = el('div', { className: 'sm-segmented' });
    profiles.setAttribute('role', 'group');
    profiles.setAttribute('aria-label', 'Device profile');
    for (const p of PROFILES) {
      const b = this.#button(PROFILE_LABELS[p], `profile-${p}`, () => {
        this.#profile = p;
        this.#presetId = null;
        this.#tile = null;
        this.#confirm = null;
        this.#message = '';
        this.#render();
      }, '');
      b.setAttribute('aria-pressed', String(p === this.#profile));
      profiles.append(b);
    }
    const types = el('div', { className: 'sm-segmented' });
    types.setAttribute('role', 'group');
    types.setAttribute('aria-label', 'Goban type');
    for (const t of TYPES) {
      const b = this.#button(t.name, `type-${t.id}`, () => {
        this.#type = t.id;
        this.#presetId = null;
        this.#tile = null;
        this.#confirm = null;
        this.#message = '';
        this.#render();
      }, '');
      b.setAttribute('aria-pressed', String(t.id === this.#type));
      types.append(b);
    }
    const exp = this.#button('Export layouts', 'export', () => {
      downloadBlob(new Blob([this.#store.exportText()], { type: 'application/json' }), 'StoneMind-layouts.json');
      this.#message = 'Exported every profile’s presets as “StoneMind-layouts.json”.';
      this.#render();
    });
    const imp = this.#button('Import layouts…', 'import', () => this.#picker.click());
    const head = el('div', { className: 'lay-head' },
      el('span', { className: 'sm-label' }, 'Profile'), profiles,
      el('span', { className: 'sm-label' }, 'Goban type'), types,
      el('span', { className: 'lay-spacer' }), exp, imp);
    const box = this.#head;
    box.replaceChildren(head);
    if (this.#confirm && this.#confirm !== 'delete') {
      const found = this.#confirm;
      const names = found.import.map((s) => PROFILE_LABELS[s.profile]).join(', ');
      const yes = this.#button('Replace them', 'import-yes', () => {
        this.#confirm = null;
        void (async () => {
          for (const set of found.import) await this.#write(set);
          this.#presetId = null;
          this.#message = `Imported the presets of ${names}.${found.problems.length ? ` Left out: ${found.problems.join('; ')}` : ''}`;
          this.#render();
        })();
      }, 'sm-btn sm-btn--primary');
      const no = this.#button('Cancel', 'import-no', () => {
        this.#confirm = null;
        this.#render();
      });
      box.append(el('div', { className: 'lay-confirm', role: 'group' }, el('p', {}, `Replace the presets of ${names} with the file’s?`), yes, no));
      queueMicrotask(() => no.focus());
    }
    if (this.#message) box.append(el('p', { className: 'lay-message', role: 'status' }, this.#message));
  }

  async #import(file: File): Promise<void> {
    const read = this.#store.read(await file.text());
    if (!read.sets.length) {
      this.#message = `That file has no layouts to import: ${read.problems.join('; ') || 'it is empty'}.`;
      this.#render();
      return;
    }
    this.#confirm = { import: read.sets, problems: read.problems };
    this.#message = '';
    this.#render();
  }

  #presetList(set: PresetSet): void {
    const def = defaultPreset(set, this.#type)?.id;
    const list = el('ul', { className: 'lay-presets' });
    list.setAttribute('aria-label', 'Presets of this profile');
    for (const p of presetsOf(set, this.#type)) {
      const b = this.#button(p.id === def ? `${p.name} (default)` : p.name, `preset-${p.id}`, () => {
        this.#presetId = p.id;
        this.#tile = null;
        this.#confirm = null;
        this.#message = '';
        this.#render();
      }, 'lay-preset');
      b.setAttribute('aria-pressed', String(p.id === this.#presetId));
      list.append(el('li', {}, b));
    }
    const add = this.#button('New preset', 'new', () => {
      const from = this.#preset();
      if (!from) return;
      const preset: Preset = { ...from, id: newPresetId(set), name: freshPresetName(set) };
      const saved = savePreset(set, preset);
      if (!saved.ok) return;
      this.#presetId = preset.id;
      this.#tile = null;
      void this.#write(saved.set, `Made “${preset.name}”, a copy of “${from.name}”.`);
    });
    this.#side.setAttribute('aria-label', 'Presets');
    this.#side.replaceChildren(el('h3', { className: 'lay-heading' }, `${TYPES.find((t) => t.id === this.#type)?.name} presets, ${PROFILE_LABELS[this.#profile]}`), list, add);
  }

  #editor(set: PresetSet, preset: Preset): void {
    const isDefault = defaultPreset(set, this.#type)?.id === preset.id;
    const name = el('input', { className: 'lay-input', value: preset.name, required: true, maxLength: 60 });
    name.dataset['key'] = 'name';
    name.addEventListener('change', () => {
      const v = name.value.trim();
      if (!v) {
        name.value = preset.name;
        return;
      }
      const saved = savePreset(set, { ...preset, name: v });
      if (saved.ok) void this.#write(saved.set, `Renamed “${preset.name}” to “${v}”.`);
    });
    const makeDefault = this.#button(isDefault ? 'The default' : 'Make default', 'default', () => {
      const saved = setDefault(set, preset.id);
      if (saved.ok) void this.#write(saved.set, `New ${TYPES.find((t) => t.id === this.#type)?.name} workspaces on ${PROFILE_LABELS[this.#profile]} use “${preset.name}”.`);
    });
    makeDefault.disabled = isDefault;
    const del = this.#button('Delete', 'delete', () => {
      this.#confirm = 'delete';
      this.#render();
    });
    del.disabled = presetsOf(set, this.#type).length < 2;
    const props = this.#props;
    props.replaceChildren(el('label', { className: 'lay-field' }, el('span', { className: 'sm-label' }, 'Name'), name), makeDefault, del);
    if (this.#confirm === 'delete') {
      const yes = this.#button('Delete', 'delete-yes', () => {
        this.#confirm = null;
        const saved = deletePreset(set, preset.id);
        if (!saved.ok) {
          this.#message = REFUSED[saved.reason] ?? saved.reason;
          this.#render();
          return;
        }
        this.#presetId = null;
        void this.#write(saved.set, `Deleted “${preset.name}”. Workspaces using it keep their layout.`);
      }, 'sm-btn sm-btn--primary');
      const no = this.#button('Keep it', 'delete-no', () => {
        this.#confirm = null;
        this.#render();
      });
      props.append(el('div', { className: 'lay-confirm', role: 'group' }, el('p', {}, `Delete “${preset.name}”?`), yes, no));
      queueMicrotask(() => no.focus());
    }

    const ws: Workspace = { id: 'layouts-edit', type: preset.type, name: preset.name, preset: preset.id, layout: preset.layout, maximised: null, focus: this.#tile ?? '' };
    const keep = this.#preview.workspace;
    this.#preview.workspace = keep && keep.maximised && find(preset.layout, keep.maximised) ? { ...ws, maximised: keep.maximised } : ws;
    this.#diagram.setAttribute('aria-label', `Preview of “${preset.name}”`);
    this.#tools.replaceChildren(this.#tileTools(preset));
  }

  /** What the player can do to the chosen tile. */
  #tileTools(preset: Preset): HTMLElement {
    const layout = preset.layout;
    const id = this.#tile;
    const t = id ? find(layout, id) : undefined;
    if (!id || t?.kind !== 'tile') return el('p', { className: 'sm-secondary' }, 'Choose a tile in the preview.');
    const label = (p: string) => PANELS[p as PanelName] ?? p;
    const tools = el('div', { className: 'lay-tools', role: 'group' });
    tools.setAttribute('aria-label', `Tile: ${t.panels.map(label).join(', ')}`);
    tools.append(el('span', { className: 'lay-tile-name' }, el('span', { className: 'sm-label' }, 'Tile'), ' ', t.panels.map(label).join(', ')));

    const choose = (key: string, choices: readonly string[]) => {
      const s = el('select', { className: 'lay-input' });
      s.dataset['key'] = key;
      s.setAttribute('aria-label', 'Panel');
      for (const p of choices) s.append(el('option', { value: p, textContent: label(p) }));
      return s;
    };
    const splits = splitChoices(layout, id, this.#profile);
    if (splits.length) {
      const panel = choose('split-panel', splits);
      const split = (side: Side) => this.#button(side === 'right' ? 'Split right' : 'Split below', `split-${side}`, () => this.#edit(splitWith(layout, id, side, panel.value), id));
      tools.append(el('span', { className: 'lay-tool' }, split('right'), split('below'), el('span', { className: 'sm-secondary' }, 'with'), panel));
    } else if (this.#profile === 'mobile') {
      tools.append(el('span', { className: 'sm-secondary' }, 'On Mobile one panel shows at a time: a preset is one tile, and its tabs are the panels’ order.'));
    }
    const tabs = tabChoices(layout, id);
    if (tabs.length) {
      const panel = choose('tab-panel', tabs);
      tools.append(el('span', { className: 'lay-tool' }, this.#button('Add as a tab', 'add-tab', () => this.#edit(tabWith(layout, id, panel.value), id)), panel));
    }
    const remove = this.#button(`Remove ${label(t.showing)}`, 'remove-panel', () => this.#edit(removePanel(layout, t.showing)));
    remove.disabled = tiles(layout).length === 1 && t.panels.length === 1;
    const removeT = this.#button('Remove tile', 'remove-tile', () => this.#edit(removeTile(layout, id)));
    removeT.disabled = layout.id === id;
    tools.append(el('span', { className: 'lay-tool' }, remove, removeT));
    return tools;
  }

  #button(text: string, key: string, click: () => void, className = 'sm-btn'): HTMLButtonElement {
    const b = el('button', { type: 'button', textContent: text });
    if (className) b.className = className;
    b.dataset['key'] = key;
    b.addEventListener('click', click);
    return b;
  }
}
