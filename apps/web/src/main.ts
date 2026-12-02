// The app shell (build plan, Milestone 1, step 1): the frame from the App Interface Design.
//
// The menu bar, the one bar under it (Workspaces, Layouts or Apps, at most one), the backdrop, the workspaces on the
// desk (Milestone 4, step 3; Play, and Review from Milestone 5, step 2), and the singleton apps, which open over them.
// Optional panels arrive in a later milestone; until then their places say so plainly.
import { type Backdrop, type BarId, BACKDROPS, BACKDROP_NAMES, BAR_IDS, PROFILE_NAMES, THEMES, THEME_NAMES, type Theme, deviceProfile, toggleBar } from './frame/logic.js';
import { type FocusedApp, SmMenuBar } from './frame/menu-bar.js';
import type { Menu } from './frame/menu.js';
import { applyBackdrop, applyTheme, loadBackdrop, loadKeys, loadTheme, loadWidths, saveKeys, saveWidths } from './frame/settings.js';
import { type KeyAction, type Keymap, KEY_ACTIONS, STANDARD_KEYS, assignKey, keyOf, keyText } from './frame/keys.js';
import { PROFILE_WIDTHS } from '@stonemind/workspace';
import { WIDTH_LIMITS, checkWidths } from './workspaces/profiles.js';
import { EnginesApp } from './engines/app.js';
import { FilesView } from './files/view.js';
import { Desk } from './workspaces/desk.js';
import { type GobanType, isOptionalPanel } from './workspaces/presets.js';
import { LayoutsApp } from './workspaces/editor.js';

type SingletonId = 'files' | 'engines' | 'layouts' | 'settings' | 'about';

const SINGLETONS: Readonly<Record<SingletonId, string>> = {
  files: 'Files',
  engines: 'Engines',
  layouts: 'Layouts',
  settings: 'Settings',
  about: 'About StoneMind',
};

const state = {
  bar: null as BarId | null,
  theme: loadTheme(),
  backdrop: loadBackdrop(),
  widths: loadWidths(),
  keys: loadKeys(),
  sheet: null as SingletonId | null,
  focused: null as SingletonId | null,
};

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};

const menuBar = $<SmMenuBar>('sm-menu-bar');
const sheetHost = $<HTMLElement>('#sheet-host');

function setTheme(theme: Theme): void {
  state.theme = theme;
  applyTheme(theme);
  renderSheet();
}

function setBackdrop(backdrop: Backdrop): void {
  state.backdrop = backdrop;
  applyBackdrop(backdrop);
  renderSheet();
}

function setBar(bar: BarId | null): void {
  state.bar = bar;
  for (const id of BAR_IDS) $<HTMLElement>(`#bar-${id}`).hidden = id !== bar;
  menuBar.bar = bar;
}

// ------------------------------------------------------------------ menus

// Theme and backdrop are set in one place, the Settings app (StoneMind › Settings…), not in these menus.
function frameMenus(): Menu[] {
  return [
    {
      label: 'Window',
      items: [
        ...BAR_IDS.map((id) => ({
          label: { workspaces: 'Workspaces bar', layouts: 'Layouts bar', apps: 'Apps bar' }[id],
          checked: () => state.bar === id,
          run: () => setBar(toggleBar(state.bar, id)),
        })),
        ...(state.sheet ? [{ label: `Close ${SINGLETONS[state.sheet]}`, run: () => closeSheet() }] : []),
      ],
    },
  ];
}

function focusedApp(): FocusedApp {
  if (state.focused) {
    const id = state.focused;
    const own = id === 'files' && files ? files.menus() : [];
    return { name: SINGLETONS[id], menus: [...own, { label: 'Window', items: [{ label: `Close ${SINGLETONS[id]}`, run: () => closeSheet() }] }] };
  }
  return { name: '', menus: frameMenus() };
}

function renderMenuBar(): void {
  menuBar.app = focusedApp();
}

menuBar.stoneMindMenu = [
  { label: 'About StoneMind', run: () => openSheet('about') },
  { label: 'Settings…', run: () => openSheet('settings') },
  { label: 'Browser Info', run: () => location.assign('capabilities/') },
];

// ------------------------------------------------------- singleton apps

// The Files app keeps its view (folder, selection, an import in progress) while it is open; closing it lets it go.
let files: FilesView | null = null;
// The Engines app lasts the whole visit, so its logs and graphs survive closing and reopening it.
let enginesApp: EnginesApp | null = null;
let layoutsApp: LayoutsApp | null = null;

let opener: HTMLElement | null = null;

function openSheet(id: SingletonId): void {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  state.sheet = id;
  renderSheet();
  sheetHost.querySelector<HTMLElement>('h2')?.focus();
}

function closeSheet(): void {
  state.sheet = null;
  files = null;
  state.focused = null;
  renderSheet();
  renderMenuBar();
  // With no workspace open the screen is empty again, so the Apps bar shows.
  if (!desk.count) setBar('apps');
  if (opener?.isConnected) opener.focus();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function settingsBody(): Node[] {
  const theme = el('fieldset', { className: 'sm-theme-picker' }, el('legend', { className: 'sm-label' }, 'Theme'));
  for (const t of THEMES) {
    const input = el('input', { type: 'radio', name: 'theme', value: t, checked: state.theme === t });
    input.addEventListener('change', () => setTheme(t));
    theme.append(el('label', {}, input, THEME_NAMES[t]));
  }
  const backdrop = el('div', { className: 'sm-segmented' });
  backdrop.setAttribute('role', 'group');
  backdrop.setAttribute('aria-labelledby', 'backdrop-label');
  for (const b of BACKDROPS) {
    const button = el('button', { type: 'button', textContent: BACKDROP_NAMES[b] });
    button.setAttribute('aria-pressed', String(state.backdrop === b));
    button.addEventListener('click', () => setBackdrop(b));
    backdrop.append(button);
  }
  return [theme, el('div', { className: 'sheet-field' }, el('span', { className: 'sm-label', id: 'backdrop-label' }, 'Backdrop'), backdrop), widthsField(), keysField()];
}

function setKeys(keys: Keymap): void {
  state.keys = keys;
  saveKeys(keys);
  desk.keysChanged();
}

/** The action whose key Settings is waiting for. */
let keyWaiting: KeyAction | null = null;

/**
 * The player's keys (the owner's decision, 2026-12-01): each action's key, changed by pressing Change and then the
 * key, or set to none. Escape keeps the key it had; Tab leaves.
 */
function keysField(): HTMLElement {
  keyWaiting = null;
  const problem = el('p', { className: 'settings-problem', role: 'alert' });
  const rows = el('ul', { className: 'settings-keys-list' });
  const draw = (focus?: string) => {
    rows.replaceChildren(...KEY_ACTIONS.map((a) => {
      const key = state.keys[a.id];
      const waiting = keyWaiting === a.id;
      const change = el('button', { type: 'button', className: 'sm-btn settings-key-change', textContent: waiting ? 'Press a key…' : 'Change' });
      change.dataset['key'] = `change:${a.id}`;
      change.setAttribute('aria-label', waiting ? `Press the key for ${a.name}, or Escape to keep ${key ? keyText(key) : 'none'}` : `Change the key for ${a.name}`);
      change.addEventListener('click', () => {
        keyWaiting = waiting ? null : a.id;
        problem.textContent = '';
        draw(`change:${a.id}`);
      });
      change.addEventListener('keydown', (e) => {
        if (keyWaiting !== a.id) return;
        if (e.key === 'Tab') {
          keyWaiting = null;
          change.textContent = 'Change';
          return;
        }
        const pressed = keyOf(e);
        if (!pressed) return;
        // The key is the answer, not a press of the button or the sheet's Escape.
        e.preventDefault();
        e.stopPropagation();
        if (pressed === 'Escape') {
          keyWaiting = null;
          draw(`change:${a.id}`);
          return;
        }
        const done = assignKey(state.keys, a.id, pressed);
        if (!done.ok) {
          problem.textContent = done.why;
          return;
        }
        problem.textContent = '';
        keyWaiting = null;
        setKeys(done.map);
        draw(`change:${a.id}`);
      });
      const none = el('button', { type: 'button', className: 'sm-btn', textContent: 'None', disabled: key === null });
      none.dataset['key'] = `none:${a.id}`;
      none.setAttribute('aria-label', `No key for ${a.name}`);
      none.addEventListener('click', () => {
        const done = assignKey(state.keys, a.id, null);
        if (done.ok) setKeys(done.map);
        keyWaiting = null;
        draw(`change:${a.id}`);
      });
      const shown = el('kbd', { className: 'settings-key' }, key ? keyText(key) : 'None');
      return el('li', { className: 'settings-keys-row' }, el('span', { className: 'settings-key-name' }, a.name), shown, change, none);
    }));
    if (focus) rows.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  draw();
  const reset = el('button', { type: 'button', className: 'sm-btn', textContent: 'Use the standard keys' });
  reset.addEventListener('click', () => {
    setKeys(STANDARD_KEYS);
    keyWaiting = null;
    problem.textContent = '';
    draw();
  });
  return el('fieldset', { className: 'settings-keys' },
    el('legend', { className: 'sm-label' }, 'Keys'),
    el('p', { className: 'sm-secondary' }, 'Keys for moving through a game in Review, anywhere in its workspace. Press Change, then the key to use.'),
    rows, problem, reset);
}

/** The device profiles' widths (design doc, "Device profiles"): where Tablet and Desktop start. */
function widthsField(): HTMLElement {
  const note = el('p', { className: 'sm-secondary' });
  const problem = el('p', { className: 'settings-problem', role: 'alert' });
  const input = (label: string, value: number) => {
    const i = el('input', { type: 'number', className: 'settings-width', min: String(WIDTH_LIMITS.min), max: String(WIDTH_LIMITS.max), step: '1', value: String(value), required: true });
    return [i, el('label', { className: 'settings-width-field' }, el('span', {}, label), i, el('span', { className: 'sm-secondary' }, 'pixels wide'))] as const;
  };
  const [tablet, tabletField] = input('Tablet from', state.widths.tablet);
  const [desktop, desktopField] = input('Desktop from', state.widths.desktop);
  const describe = () => {
    note.textContent = `Narrower than Tablet is Mobile. This window is ${document.documentElement.clientWidth} pixels wide: ${PROFILE_NAMES[profileNow()]}.`;
  };
  const apply = (widths: { tablet: number; desktop: number }) => {
    const why = checkWidths(widths);
    problem.textContent = why ?? '';
    if (why) return;
    state.widths = widths;
    saveWidths(widths);
    onResize();
    describe();
  };
  const changed = () => apply({ tablet: tablet.valueAsNumber, desktop: desktop.valueAsNumber });
  tablet.addEventListener('change', changed);
  desktop.addEventListener('change', changed);
  const reset = el('button', { type: 'button', className: 'sm-btn', textContent: 'Use the standard widths' });
  reset.addEventListener('click', () => {
    tablet.value = String(PROFILE_WIDTHS.tablet);
    desktop.value = String(PROFILE_WIDTHS.desktop);
    apply(PROFILE_WIDTHS);
  });
  describe();
  const set = el('fieldset', { className: 'settings-widths' }, el('legend', { className: 'sm-label' }, 'Device profiles'), tabletField, desktopField, note, problem, reset);
  return set;
}

function sheetBody(id: SingletonId): Node[] {
  switch (id) {
    case 'settings':
      return settingsBody();
    case 'files':
      files ??= new FilesView(() => {
        if (state.focused === 'files') renderMenuBar();
      }, { openReview: (path) => openGoban('review', path), openProblems: (path) => openGoban('problems', path) });
      return [files.element];
    case 'engines':
      enginesApp ??= new EnginesApp({ workspacesUsing: (id) => desk.workspacesUsing(id) });
      return [enginesApp.element];
    case 'layouts':
      layoutsApp ??= new LayoutsApp(desk.presets, profileNow);
      return [layoutsApp.element];
    case 'about':
      return [
        el('p', {}, 'StoneMind is a Go coaching companion in early development. So far it has Files, Engines, Layouts, and in workspaces Play, a game against an engine; Review, a recorded game to move through and add to; and Problems, a set of problems to solve; with a game tree, notes, analysis and territory panels to add to them.'),
        el('p', {}, 'StoneMind is under the MIT licence. Its starter set of problems, Go Game Guru’s Weekly Go Problems by David Ormerod and An Younggil, is not: it is under its own licence, CC BY-NC-SA 4.0, which lets it be shared with credit, not for commercial purposes.'),
      ];
    default:
      return [el('p', { className: 'sm-secondary' }, `${SINGLETONS[id]} is not built yet.`)];
  }
}

function renderSheet(): void {
  const id = state.sheet;
  // The open singleton's tile is lit in the Apps bar.
  for (const tile of document.querySelectorAll<HTMLButtonElement>('#bar-apps [data-singleton]')) {
    if (tile.dataset['singleton'] === id) tile.setAttribute('aria-current', 'true');
    else tile.removeAttribute('aria-current');
  }
  // The empty-desk note shows only while nothing is open; the workspaces take no input while an app is over them.
  $<HTMLElement>('.desk-empty').hidden = id !== null || desk.count > 0;
  desk.strip.inert = id !== null;
  if (!id) {
    sheetHost.replaceChildren();
    sheetHost.hidden = true;
    return;
  }
  // Keep focus where it was when the sheet re-renders for a changed setting.
  const active = document.activeElement;
  const activeKey = active instanceof HTMLElement && sheetHost.contains(active) ? (active.getAttribute('value') ?? active.textContent) : null;
  const title = el('h2', { className: 'sheet-title', tabIndex: -1, id: 'sheet-title' }, SINGLETONS[id]);
  const close = el('button', { type: 'button', className: 'sm-btn sm-icon-btn sheet-close', title: `Close ${SINGLETONS[id]}` });
  close.setAttribute('aria-label', `Close ${SINGLETONS[id]}`);
  close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  close.addEventListener('click', closeSheet);
  const sheet = el('section', { className: 'sm-glass sheet' }, el('div', { className: 'sheet-head' }, title, close), ...sheetBody(id));
  sheet.setAttribute('aria-labelledby', 'sheet-title');
  sheet.dataset['app'] = id;
  sheetHost.replaceChildren(sheet);
  sheetHost.hidden = false;
  if (activeKey && id !== 'files' && id !== 'engines') {
    for (const c of sheet.querySelectorAll<HTMLElement>('input, button')) {
      if ((c.getAttribute('value') ?? c.textContent) === activeKey) {
        c.focus();
        break;
      }
    }
  }
}

sheetHost.addEventListener('focusin', () => {
  if (state.sheet && state.focused !== state.sheet) {
    state.focused = state.sheet;
    renderMenuBar();
  }
});
sheetHost.addEventListener('keydown', (e) => {
  // Escape in an app's own dialog closes that dialog, not the app.
  if (e.key === 'Escape' && state.sheet && !(e.target instanceof Element && e.target.closest('dialog'))) {
    e.preventDefault();
    closeSheet();
  }
});
// A press on the desk outside the open app unfocuses it. A press inside the app keeps it focused, even when what was
// pressed is replaced (opening a folder in Files redraws its list, so focus never comes back to the sheet).
$<HTMLElement>('#desk').addEventListener('pointerdown', (e) => {
  if (state.focused && !(e.target instanceof Node && sheetHost.contains(e.target))) {
    state.focused = null;
    renderMenuBar();
  }
});

// ------------------------------------------------------------- workspaces

const desk = new Desk({
  openEngines: () => openSheet('engines'),
  openFiles: () => openSheet('files'),
  keys: () => state.keys,
  profile: () => profileNow(),
  changed: () => {
    desk.renderWorkspacesBar($<HTMLElement>('#workspaces-body'), () => setBar('apps'));
    desk.renderLayoutsBar($<HTMLElement>('#layouts-body'));
    $<HTMLElement>('.desk-empty').hidden = state.sheet !== null || desk.count > 0;
    // The panels join the workspace shown: with none, their tiles say why they can't be used.
    $<HTMLElement>('#apps-panels-note').hidden = desk.count > 0;
    for (const b of document.querySelectorAll<HTMLButtonElement>('#bar-apps [data-panel]')) {
      if (desk.count > 0) b.removeAttribute('aria-disabled');
      else b.setAttribute('aria-disabled', 'true');
    }
    // The last workspace closed: the screen is empty again, so the Apps bar shows.
    if (!desk.count && !state.sheet && state.bar !== 'apps') setBar('apps');
  },
});
$<HTMLElement>('#desk').prepend(desk.strip);

/** Opens a new workspace of a goban type; Review opens the game at `path`, and Problems the set, if given. */
function openGoban(type: string, path?: string): void {
  if (type !== 'play' && type !== 'review' && type !== 'problems') return;
  if (state.sheet) closeSheet();
  desk.open(type as GobanType, path);
  // The workspace takes the screen; the bars are a press away.
  setBar(null);
}

for (const button of document.querySelectorAll<HTMLButtonElement>('#bar-apps [data-goban]')) {
  button.addEventListener('click', () => openGoban(button.dataset['goban'] ?? ''));
}

/** Adds an optional panel to the shown workspace (Milestone 5, step 3), which then takes the screen. */
function openPanel(name: string): void {
  if (!isOptionalPanel(name) || !desk.count) return;
  if (state.sheet) closeSheet();
  setBar(null);
  desk.addPanel(name);
}

for (const button of document.querySelectorAll<HTMLButtonElement>('#bar-apps [data-panel]')) {
  button.addEventListener('click', () => openPanel(button.dataset['panel'] ?? ''));
}

// Keys 1 to 9 show workspaces 1 to 9 (design doc, "Workspaces"), unless an app is open or the key is typed into a field.
document.addEventListener('keydown', (e) => {
  if (state.sheet || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^[1-9]$/.test(e.key)) return;
  const t = e.target;
  if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select, [role="textbox"]'))) return;
  if (desk.showNumber(Number(e.key))) e.preventDefault();
});
// The player's keys (Settings) act in the shown workspace: from anywhere in it, or with nothing focused, but not in a
// field, nor where something else used the key (the board's own arrow keys).
document.addEventListener('keydown', (e) => {
  if (state.sheet || e.defaultPrevented) return;
  const t = e.target;
  if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select, [role="textbox"]'))) return;
  if (t instanceof Node && t !== document.body && t !== document.documentElement && !desk.strip.contains(t)) return;
  if (desk.key(e)) e.preventDefault();
});
addEventListener('pagehide', () => {
  desk.leaving();
  void desk.flush();
});
// Back from the browser's cache: panels in tabs of their own join again.
addEventListener('pageshow', (e) => {
  if (e.persisted) desk.back();
});

// ------------------------------------------------------------- apps bar

for (const button of document.querySelectorAll<HTMLButtonElement>('#bar-apps [data-singleton]')) {
  const id = button.dataset['singleton'] as SingletonId;
  button.addEventListener('click', () => {
    if (state.sheet === id) sheetHost.querySelector<HTMLElement>('h2')?.focus();
    else openSheet(id);
  });
}

// ------------------------------------------------------- profile, start

const profile = $<HTMLElement>('#layouts-profile');
let shownProfile = '';
function profileNow() {
  return deviceProfile(document.documentElement.clientWidth, state.widths);
}
function onResize(): void {
  const now = profileNow();
  const name = PROFILE_NAMES[now];
  profile.textContent = name;
  menuBar.status = [name];
  // A new profile: the open workspaces take their layouts for it, and the Layouts bar its presets.
  if (now !== shownProfile) {
    shownProfile = now;
    desk.profileChanged();
    desk.renderLayoutsBar($<HTMLElement>('#layouts-body'));
  }
}
new ResizeObserver(onResize).observe(document.documentElement);

menuBar.addEventListener('sm-bar-toggle', (e) => setBar(toggleBar(state.bar, (e as CustomEvent<{ bar: BarId }>).detail.bar)));
applyBackdrop(state.backdrop);
// Nothing is open at startup, so the Apps bar shows; unless the bridge's pairing link opened the app, which goes to
// Engines.
setBar('apps');
if (/[#&]bridge=/.test(location.hash)) openSheet('engines');
renderMenuBar();
onResize();
// The workspaces of the last visit come back; with any, the workspace shows rather than the Apps bar.
void desk.load().then(() => {
  if (desk.count && state.bar === 'apps' && !state.sheet) setBar(null);
});
