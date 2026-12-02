// A panel in a tab of its own (build plan, Milestone 5, step 8): the panel the address names, on a copy of its
// workspace's session kept in step with StoneMind's tab (link.ts). The heading and the tab's title name the panel and
// its workspace; a line says when the workspace can't be reached, and why the panel has nothing to follow. When the
// panel goes back to its workspace, or is closed there, the tab closes if the browser lets it.
import { type MadePanel, makePanel } from '../panels/make.js';
import { loadBackdrop, loadTheme } from '../frame/settings.js';
import { PANELS, isOptionalPanel } from '../workspaces/presets.js';
import { CHANNEL, type GoneWhy, PanelMirror } from './link.js';

/** How long the tab waits for its workspace before saying it can't be reached. */
const WAIT = 2000;

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
};

const title = $('tab-title');
const where = $('tab-where');
const status = $('tab-status');
const host = $('tab-panel');

const params = new URLSearchParams(location.search);
const desk = params.get('desk');
const workspace = params.get('workspace');
const name = params.get('panel') ?? '';
const type = params.get('type') === 'play' ? 'play' : params.get('type') === 'problems' ? 'problems' : 'review';

/** The theme and backdrop chosen in StoneMind's tab, as they change there. */
function look(): void {
  const root = document.documentElement;
  const theme = loadTheme();
  if (theme === 'system') delete root.dataset['theme'];
  else root.dataset['theme'] = theme;
  root.dataset['backdrop'] = loadBackdrop();
}
addEventListener('storage', (e) => {
  if (e.key === null || e.key === 'stonemind.theme' || e.key === 'stonemind.backdrop') look();
});

const GONE: Readonly<Record<GoneWhy, (label: string) => string>> = {
  back: (label) => `${label} went back to its workspace.`,
  closed: (label) => `${label} was closed in its workspace.`,
  workspace: () => 'Its workspace was closed.',
  missing: () => 'Its workspace isn’t open in the StoneMind tab that opened this one, or hasn’t this panel now.',
};

if (!desk || !workspace || !isOptionalPanel(name)) {
  title.textContent = 'StoneMind';
  status.textContent = 'This address doesn’t name a panel of a workspace. Open panels in tabs of their own from a panel’s Move menu.';
  host.hidden = true;
} else {
  const label = PANELS[name];
  title.textContent = label;
  const mirror = new PanelMirror(new BroadcastChannel(CHANNEL), { desk, workspace, panel: name, tab: crypto.randomUUID() });
  let panel: MadePanel | null = makePanel(name, type, mirror);
  host.append(panel.element);
  let waited = false;

  const show = (): void => {
    const named = mirror.name ?? '';
    where.textContent = named ? `Workspace: ${named}` : '';
    document.title = named ? `${label} · ${named} · StoneMind` : `${label} · StoneMind`;
    switch (mirror.status) {
      case 'joining':
        status.textContent = waited ? 'Its workspace isn’t open in StoneMind. This tab follows it again when it is.' : 'Connecting to its workspace…';
        break;
      case 'linked':
        status.textContent = '';
        break;
      case 'away':
        status.textContent = 'StoneMind’s tab has closed or is reloading. This tab follows its workspace again when it is back.';
        break;
      case 'gone': {
        status.textContent = `${GONE[mirror.why ?? 'missing'](label)} You can close this tab.`;
        panel?.dispose();
        panel = null;
        host.replaceChildren();
        host.hidden = true;
        mirror.dispose();
        // A tab opened by StoneMind's tab can close itself.
        window.close();
        break;
      }
    }
  };
  mirror.addEventListener('change', show);
  mirror.addEventListener('status', show);
  setTimeout(() => {
    waited = true;
    show();
  }, WAIT);
  // Closed or reloaded: the panel goes back to its workspace. Back from the browser's cache: it joins again.
  addEventListener('pagehide', () => mirror.leave());
  addEventListener('pageshow', (e) => {
    if (e.persisted) mirror.join();
  });
  show();
  mirror.join();
}
