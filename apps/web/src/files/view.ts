// The Files app (build plan, Milestone 1, step 4): a file browser in the style of macOS Finder over the file kit
// (`@stonemind/files`). A singleton app: one instance, belonging to no workspace.
//
// Folders hold files; filters narrow what is shown:
// - Folders are where files are kept, starting at This browser. The player always browses a folder, and its folders
//   always show.
// - Filters (Games, Problems, Weights, Configs) are kinds of file. A file's kind is worked out from its name and
//   content when it is imported (kinds.ts), and the player can change a game to a problem and back. Any number of
//   filters can be on; the open folder then shows only files of those kinds. With none on, it shows every file.
// A file of no kind Files knows is refused. Beside them: this browser's storage; a sortable list; an inspector (for
// KataGo networks: the network from its name, the model version from its header, a SHA-256 on request); import from the
// file picker or by dropping files, streamed with progress and a Cancel button; new folder, move, rename, download and
// delete (with a confirmation).
//
// For games and problems (Milestone 2, step 6), the list adds the SGF's own columns (games.ts), and the inspector shows
// the game information, `RU[]` beside the rule set it maps to, and a board preview of the main line's last position.
import { GobanView } from '@stonemind/goban/view';
import { type FileEntry, NotFoundError, OpfsFileStore, type StorageInfo, downloadBlob, filesFromDrop, importFiles, join, nameOf, normalize, parentOf, requestPersistence, storageInfo } from '@stonemind/files';
import type { Menu } from '../frame/menu.js';
import { type Progress, emptyProgress, fileProgressText, loadProgress } from '../problems/progress.js';
import { STARTER_COUNT, STARTER_FOLDER, addStarterSet } from '../problems/starter.js';
import { coalesced } from './coalesce.js';
import { type CatalogData, emptyCatalog, isAppPath, loadCatalog, saveCatalog, walk, withEntry, withMove, without } from './catalog.js';
import { GAME_COLUMNS, type GameField, type GamePreview, type GameSummary, readGamePreview, readGameSummary, rulesText, timeText } from './games.js';
import { ACCEPTED, type FileKind, KINDS, KIND_NAMES, evaluateKind } from './kinds.js';
import { type WeightsHeader, describeNetwork, formatBytes, grouped, parseWeightsName, readWeightsHeader, sha256 } from './weights.js';

type SortKey = 'name' | 'size' | 'modified' | GameField;

// What was read from a file, kept while its size and date stay the same.
interface Read<T> {
  readonly stamp: string;
  readonly value?: T;
  readonly error?: string;
}
const stampOf = (e: FileEntry): string => `${e.size ?? 0}:${e.lastModified ?? 0}`;
const isGameKind = (k: FileKind | undefined): boolean => k === 'game' || k === 'problem';

interface ImportTask {
  name: string;
  index: number;
  count: number;
  written: number;
  size: number;
  abort: AbortController;
}

interface Column {
  readonly label: string;
  readonly key?: SortKey;
  readonly numeric?: boolean;
  readonly cell: (e: FileEntry) => string;
}

// Folders first, then the order chosen; files without a value for a game column after those with one.
const compare = (x: string | number | undefined, y: string | number | undefined): number => {
  if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
  return x < y ? -1 : x > y ? 1 : 0;
};

// The empty folders an earlier version of this app made at the top of this browser's storage, when it took kinds for
// folders. They are removed once if still empty; anything the player put in them stays.
const OLD_KIND_FOLDERS = ['/games', '/problems', '/weights', '/configs'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { dataset?: Record<string, string> } = {}, ...children: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children.filter((c): c is Node | string => c !== null));
  return node;
}

function button(text: string, onClick: () => void, props: Partial<HTMLButtonElement> & { dataset?: Record<string, string> } = {}): HTMLButtonElement {
  const b = el('button', { type: 'button', className: 'sm-btn files-btn', ...props }, text);
  b.addEventListener('click', onClick);
  return b;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// Every change to the catalog, and the file operations it follows (move, rename, delete), runs under this Web Lock, so
// two refreshes, an import and a move, or two tabs, never write it from different snapshots.
const CATALOG_LOCK = 'stonemind-files-catalog';
const withCatalogLock = <T>(fn: () => Promise<T>): Promise<T> => navigator.locks.request(CATALOG_LOCK, fn) as Promise<T>;

/** A folder's name for the player: "This browser" for the top. */
export const folderName = (path: string): string => (path === '/' ? 'This browser' : path);

export interface FilesOptions {
  /** Opens a game in a new Review workspace (Milestone 5, step 2). */
  readonly openReview?: (path: string) => void;
  /** Opens a problem file, or a folder of them, in a new Problems workspace (Milestone 6, step 4). */
  readonly openProblems?: (path: string) => void;
}

export class FilesView {
  readonly element = el('div', { className: 'files' });
  #store: OpfsFileStore | null = null;
  #error = '';
  #messages: { text: string; ok: boolean }[] = [];
  /** Refreshes, coalesced: many changes at once (an import, the starter set) refresh a few times, not once each. */
  readonly #refresh = coalesced(() => this.#refreshNow());
  #folder = '/';
  #filters = new Set<FileKind>();
  #all: FileEntry[] = [];
  #catalog: CatalogData = emptyCatalog();
  /** Problems' progress (Milestone 6, step 5), for a problem file's details. */
  #progress: Progress = emptyProgress();
  #why = new Map<string, string>();
  #entries: FileEntry[] = [];
  #selected: string | null = null;
  #sort: { key: SortKey; descending: boolean } = { key: 'name', descending: false };
  #storage: StorageInfo | null = null;
  #task: ImportTask | null = null;
  #header = new Map<string, WeightsHeader | string>();
  #checksums = new Map<string, string>();
  #summaries = new Map<string, Read<GameSummary>>();
  #previews = new Map<string, Read<GamePreview>>();
  #previewing = new Set<string>();
  #steps = new Map<string, number>();
  #onChange: () => void;
  #options: FilesOptions;
  /** The parts kept between renders (`render`): the body, its main pane, and the table shown with what it shows. */
  #body: HTMLElement | null = null;
  #main: HTMLElement | null = null;
  #table: { readonly key: string; readonly wrap: HTMLElement } | null = null;
  #bar: { readonly root: HTMLElement; readonly buttons: Record<'move' | 'download' | 'rename' | 'remove', HTMLButtonElement>; folder: string | null } | null = null;
  #shown = '';

  constructor(onMenusChanged: () => void = () => {}, options: FilesOptions = {}) {
    this.#onChange = onMenusChanged;
    this.#options = options;
    void this.#open();
  }

  async #open(): Promise<void> {
    try {
      this.#store = await OpfsFileStore.open();
      for (const path of OLD_KIND_FOLDERS) {
        const e = await this.#store.stat(path);
        if (e?.kind === 'directory' && !(await this.#store.list(path)).length) await this.#store.remove(path);
      }
      this.#store.addEventListener('change', () => void this.refresh().catch((e: unknown) => {
        this.#error = e instanceof Error ? e.message : String(e);
        this.render();
      }));
      await this.refresh();
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
      this.render();
    }
  }

  /** The kind of the file at `path`, if it has one. */
  kindOf(path: string): FileKind | undefined {
    return this.#catalog.files[path]?.kind;
  }

  refresh(): Promise<void> {
    return this.#refresh();
  }

  async #refreshNow(): Promise<void> {
    const store = this.#store;
    if (!store) return;
    await withCatalogLock(async () => {
      const all = await walk(store);
      const loaded = await loadCatalog(store);
      // Work out the kind of any file the catalog doesn't know yet.
      let catalog = loaded;
      for (const e of all) {
        if (e.kind !== 'file' || catalog.files[e.path]) continue;
        // A file that is being written or removed meanwhile is worked out on a later refresh.
        const result = await store.read(e.path).then((blob) => evaluateKind(e.name, blob)).catch(() => null);
        if (result && 'kind' in result) {
          catalog = withEntry(catalog, e.path, { kind: result.kind, by: 'evaluated' });
          this.#why.set(e.path, result.why);
        }
      }
      // Forget entries for files that are gone.
      for (const path of Object.keys(catalog.files)) if (!all.some((e) => e.path === path)) catalog = without(catalog, path);
      if (catalog !== loaded) await saveCatalog(store, catalog);
      this.#all = all;
      this.#catalog = catalog;
    });
    // The folder this refresh lists. Where another is opened before it draws, it leaves the page alone: openFolder's own
    // refresh, queued behind this one, draws that folder. Drawing would show the new folder's name over this one's files.
    const asked = this.#folder;
    let folder = asked;
    let entries: FileEntry[];
    try {
      entries = (await store.list(folder)).filter((e) => !isAppPath(e.path));
    } catch (e) {
      if (!(e instanceof NotFoundError)) throw e;
      folder = '/';
      entries = (await store.list('/')).filter((e) => !isAppPath(e.path));
    }
    if (this.#folder !== asked) return;
    this.#folder = folder;
    this.#entries = entries;
    if (this.#selected && !this.#visible().some((e) => e.path === this.#selected)) this.#selected = null;
    await this.#readSummaries(store);
    this.#progress = await loadProgress(store).catch(() => emptyProgress());
    this.#storage = await storageInfo().catch(() => null);
    if (this.#folder !== folder) return;
    // A refresh that finds nothing new (the change notice that follows the player's own action, say) leaves the page
    // alone: re-rendering would replace the controls under the player's hand, and a press in flight could be lost.
    const shown = JSON.stringify([this.#folder, [...this.#filters], this.#selected, this.#all, this.#catalog, this.#progress, this.#entries, this.#storage, this.#messages, this.#error]);
    if (shown === this.#shown) return;
    this.#shown = shown;
    this.render();
    this.#onChange();
  }

  /** Reads the game information of the open folder's games and problems that haven't been read since they changed. */
  async #readSummaries(store: OpfsFileStore): Promise<void> {
    for (const e of this.#entries) {
      if (e.kind !== 'file' || !isGameKind(this.kindOf(e.path))) continue;
      const stamp = stampOf(e);
      if (this.#summaries.get(e.path)?.stamp === stamp) continue;
      try {
        const bytes = new Uint8Array(await (await store.read(e.path)).arrayBuffer());
        this.#summaries.set(e.path, { stamp, value: readGameSummary(bytes) });
      } catch (err) {
        // A file removed meanwhile is dropped on the next refresh; one that can't be read says why in the inspector.
        this.#summaries.set(e.path, { stamp, error: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  #summary(e: FileEntry): GameSummary | undefined {
    const read = this.#summaries.get(e.path);
    return read?.stamp === stampOf(e) ? read.value : undefined;
  }

  // ---------------------------------------------------------- actions

  /** Turns a filter on or off. */
  toggleFilter(kind: FileKind): void {
    if (this.#filters.has(kind)) this.#filters.delete(kind);
    else this.#filters.add(kind);
    if (this.#selected && !this.#visible().some((e) => e.path === this.#selected)) this.#selected = null;
    this.render();
    this.#onChange();
  }

  /** Turns every filter off, so every file in the folder shows. */
  clearFilters(): void {
    this.#filters.clear();
    this.render();
    this.#onChange();
  }

  /** The open folder's contents that the filters let through: every folder, and the files of the kinds that are on. */
  #visible(): FileEntry[] {
    if (!this.#filters.size) return this.#entries;
    return this.#entries.filter((e) => {
      if (e.kind === 'directory') return true;
      const k = this.kindOf(e.path);
      return k !== undefined && this.#filters.has(k);
    });
  }

  /** Shows a folder's contents. */
  openFolder(path: string): void {
    this.#folder = normalize(path);
    this.#selected = null;
    this.#messages = [];
    void this.refresh();
  }

  get selected(): FileEntry | null {
    return this.#visible().find((e) => e.path === this.#selected) ?? null;
  }

  /** Where imported files and new folders go: the open folder. */
  get #target(): string {
    return this.#folder;
  }

  // One file input for the app's life. Whatever files it is given are imported when it fires `change`; `cancel` is
  // ignored. (Firefox under Playwright fires `cancel` and then `change` for the same pick, so a picker that settles
  // on the first of them sees nothing chosen.)
  #picker = (() => {
    const input = el('input', { type: 'file', multiple: true });
    input.addEventListener('change', () => {
      const files = [...(input.files ?? [])];
      input.value = '';
      if (files.length) void this.import(files);
    });
    return input;
  })();

  /** Opens the browser's file picker; the chosen files are imported. */
  importPicked(): void {
    this.#picker.click();
  }

  /** Imports files: each one's kind is worked out first, and files of no kind Files takes are refused. */
  /** Copies the starter set into Files (Milestone 6, step 6): the files missing from its folder. */
  async addStarter(): Promise<void> {
    const store = this.#store;
    if (!store || this.#task) return;
    this.#error = '';
    this.#messages = [{ text: 'Adding the starter problems…', ok: true }];
    this.render();
    let said: { text: string; ok: boolean };
    try {
      const written = await addStarterSet(store);
      const where = STARTER_FOLDER.slice(1);
      said = { text: written ? `Added Go Game Guru’s ${STARTER_COUNT} problems in ${where}.` : `The starter problems are already in Files, in ${where}.`, ok: true };
      if (this.#folder === '/') this.#selected = STARTER_FOLDER;
    } catch (e) {
      said = { text: `The starter problems couldn’t be added: ${e instanceof Error ? e.message : String(e)}`, ok: false };
    }
    // Said once the list shows the files, as after an import.
    this.#messages = [];
    await this.refresh();
    this.#messages = [said];
    this.render();
  }

  async import(files: File[]): Promise<void> {
    const store = this.#store;
    if (!store || this.#task) return;
    this.#error = '';
    this.#messages = [];
    const accepted: { file: File; kind: FileKind; why: string }[] = [];
    for (const file of files) {
      const result = await evaluateKind(file.name, file);
      if ('kind' in result) accepted.push({ file, kind: result.kind, why: result.why });
      else this.#messages.push({ text: `Not imported: ${result.refused}`, ok: false });
    }
    if (!accepted.length) {
      this.render();
      return;
    }
    const dir = this.#target;
    const abort = new AbortController();
    this.#task = { name: '', index: 0, count: accepted.length, written: 0, size: 0, abort };
    this.render();
    let written: string[] = [];
    try {
      written = await importFiles(store, accepted.map((a) => a.file), dir, {
        signal: abort.signal,
        onProgress: (p) => {
          Object.assign(this.#task ?? {}, p);
          this.#renderTask();
        },
      });
    } catch (e) {
      if ((e as { name?: string }).name !== 'AbortError') this.#error = `Import failed: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      this.#task = null;
    }
    const imported: { text: string; ok: boolean }[] = [];
    await withCatalogLock(async () => {
      let catalog = await loadCatalog(store);
      for (const [i, path] of written.entries()) {
        const a = accepted[i];
        if (!a) continue;
        catalog = withEntry(catalog, path, { kind: a.kind, by: 'evaluated' });
        this.#why.set(path, a.why);
        imported.push({ text: `Imported ${a.file.name} as ${KIND_NAMES[a.kind].a} into ${folderName(dir)}. ${a.why}`, ok: true });
      }
      await saveCatalog(store, catalog);
    });
    // Said once the list shows the files: a refresh already under way when they were written may draw before them.
    await this.refresh();
    this.#messages.push(...imported);
    this.render();
  }

  /** Changes the kind of the selected file (a game to a problem, or back). */
  async setKind(path: string, kind: FileKind): Promise<void> {
    const store = this.#store;
    if (!store) return;
    await this.#run(() => withCatalogLock(async () => saveCatalog(store, withEntry(await loadCatalog(store), path, { kind, by: 'player' }))));
  }

  async newFolder(): Promise<void> {
    const name = await this.#ask('New folder', 'Name', '', 'Create');
    if (!name || !this.#store) return;
    await this.#run(() => this.#store?.mkdir(join(this.#target, name)));
  }

  async #moveTo(from: string, to: string): Promise<void> {
    const store = this.#store;
    if (!store) return;
    await withCatalogLock(async () => {
      await store.move(from, to);
      await saveCatalog(store, withMove(await loadCatalog(store), from, to));
    });
    if (this.#selected === from) this.#selected = to;
  }

  async rename(): Promise<void> {
    const entry = this.selected;
    if (!entry) return;
    const name = await this.#ask(`Rename ${entry.name}`, 'New name', entry.name, 'Rename');
    if (!name || name === entry.name) return;
    await this.#run(() => this.#moveTo(entry.path, join(parentOf(entry.path), name)));
  }

  /** Moves the selected file or folder into another folder. */
  async move(): Promise<void> {
    const entry = this.selected;
    if (!entry) return;
    const folders = ['/', ...this.#all.filter((e) => e.kind === 'directory').map((e) => e.path)]
      .filter((p) => p !== parentOf(entry.path) && p !== entry.path && !p.startsWith(entry.path + '/'));
    if (!folders.length) {
      this.#messages = [{ text: 'There is no other folder to move it to. Make one with New folder.', ok: false }];
      this.render();
      return;
    }
    const select = el('select', { className: 'files-input', id: 'files-folder' }, ...folders.map((p) => el('option', { value: p }, folderName(p))));
    if (!(await this.#dialog(`Move ${entry.name}`, [el('label', { htmlFor: 'files-folder', className: 'sm-label' }, 'To folder'), select], 'Move'))) return;
    await this.#run(() => this.#moveTo(entry.path, join(select.value, entry.name)));
  }

  async remove(): Promise<void> {
    const entry = this.selected;
    const store = this.#store;
    if (!entry || !store) return;
    const what = entry.kind === 'directory' ? `the folder ${entry.name} and everything in it` : entry.name;
    if (!(await this.#confirm(`Delete ${what}?`, 'It is removed from this browser’s storage. This cannot be undone.', 'Delete'))) return;
    await this.#run(() => withCatalogLock(async () => {
      await store.remove(entry.path, { recursive: true });
      await saveCatalog(store, without(await loadCatalog(store), entry.path));
    }));
  }

  async download(): Promise<void> {
    const entry = this.selected;
    if (!entry || entry.kind !== 'file' || !this.#store) return;
    downloadBlob(await this.#store.read(entry.path), entry.name);
  }

  async keepFiles(): Promise<void> {
    await requestPersistence().catch(() => false);
    await this.refresh();
  }

  async computeChecksum(path: string): Promise<void> {
    if (!this.#store) return;
    const redraw = () => this.element.querySelector('.files-inspector')?.replaceWith(this.#inspector());
    this.#checksums.set(path, 'Computing…');
    redraw();
    try {
      this.#checksums.set(path, await sha256(await this.#store.read(path)));
    } catch (e) {
      this.#checksums.set(path, `Could not compute it: ${e instanceof Error ? e.message : String(e)}`);
    }
    redraw();
  }

  async #run(action: () => Promise<unknown> | undefined): Promise<void> {
    try {
      this.#error = '';
      this.#messages = [];
      await action();
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
    }
    await this.refresh();
  }

  /** The Files app's menus, for the menu bar while it is focused. */
  menus(): Menu[] {
    const s = this.selected;
    const sortItem = (key: SortKey, label: string) => ({ label: `Sort by ${label}`, checked: () => this.#sort.key === key, run: () => this.sortBy(key) });
    return [
      {
        label: 'File',
        items: [
          ...(this.#options.openReview ? [{ label: 'Open in Review', disabled: !this.#reviewable(s), run: () => this.#openReview() }] : []),
          ...(this.#options.openProblems ? [{ label: 'Open in Problems', disabled: !this.#solvable(s), run: () => this.#openProblems() }] : []),
          { label: 'Import…', run: () => this.importPicked() },
          { label: 'Add the starter problems', run: () => void this.addStarter() },
          { label: 'New folder…', run: () => void this.newFolder() },
          { label: 'Move to…', disabled: !s, run: () => void this.move() },
          { label: 'Download', disabled: s?.kind !== 'file', run: () => void this.download() },
          { label: 'Rename…', disabled: !s, run: () => void this.rename() },
          { label: 'Delete…', disabled: !s, run: () => void this.remove() },
        ],
      },
      {
        label: 'View',
        items: [
          ...KINDS.map((k) => ({ label: `Show ${KIND_NAMES[k].plural}`, checked: () => this.#filters.has(k), run: () => this.toggleFilter(k) })),
          { label: 'Show all files', disabled: !this.#filters.size, run: () => this.clearFilters() },
          sortItem('name', 'name'),
          sortItem('size', 'size'),
          sortItem('modified', 'date modified'),
        ],
      },
      {
        label: 'Go',
        items: [
          { label: 'Up one folder', disabled: this.#folder === '/', run: () => this.openFolder(parentOf(this.#folder)) },
          { label: 'This browser', disabled: this.#folder === '/', run: () => this.openFolder('/') },
        ],
      },
    ];
  }

  sortBy(key: SortKey): void {
    // Size and date start with the largest and newest; names and the game columns start from A, or the smallest.
    this.#sort = { key, descending: this.#sort.key === key ? !this.#sort.descending : key === 'size' || key === 'modified' };
    this.render();
  }

  // ---------------------------------------------------------- dialogs

  #dialog(title: string, body: Node[], ok: string): Promise<boolean> {
    return new Promise((resolve) => {
      const dialog = el('dialog', { className: 'files-dialog' });
      const form = el('form', { method: 'dialog' }, el('h3', { className: 'files-dialog-title' }, title), ...body,
        // The default button comes first, so Enter in the field chooses it; the row is reversed to show it on the right.
        el('div', { className: 'files-dialog-actions' },
          el('button', { type: 'submit', value: 'ok', className: 'sm-btn sm-btn--primary' }, ok),
          el('button', { type: 'submit', value: 'cancel', className: 'sm-btn', formNoValidate: true }, 'Cancel')));
      dialog.append(form);
      dialog.addEventListener('close', () => {
        resolve(dialog.returnValue === 'ok');
        dialog.remove();
      });
      this.element.append(dialog);
      dialog.showModal();
    });
  }

  async #ask(title: string, label: string, value: string, ok: string): Promise<string | null> {
    const input = el('input', { type: 'text', value, required: true, className: 'files-input', id: 'files-name' });
    input.setAttribute('autocomplete', 'off');
    const yes = await this.#dialog(title, [el('label', { htmlFor: 'files-name', className: 'sm-label' }, label), input], ok);
    const name = input.value.trim();
    return yes && name ? name : null;
  }

  #confirm(title: string, text: string, ok: string): Promise<boolean> {
    return this.#dialog(title, [el('p', {}, text)], ok);
  }

  // ---------------------------------------------------------- rendering

  render(): void {
    // Keep focus on the same control (by its data-key) across a re-render.
    const focused = document.activeElement;
    const active = focused instanceof HTMLElement && this.element.contains(focused) ? focused.dataset['key'] : undefined;
    if (!this.#store) {
      this.#replaceContent(el('p', { className: 'files-note' }, this.#error ? `Files can’t open this browser’s storage: ${this.#error}` : 'Opening this browser’s storage…'));
      return;
    }
    // Keep where each pane is scrolled: a re-render would otherwise jump a long list back to the top under the player's
    // pointer (and a double-click's second click would land on whatever moved there). The body and the main pane are
    // kept, and keep theirs.
    const panes = ['.files-side', '.files-inspector'];
    const scroll = panes.map((sel) => this.element.querySelector(sel)?.scrollTop ?? 0);
    if (!this.#body) {
      this.#main = this.#newMain();
      this.#body = el('div', { className: 'files-body' }, el('div', { className: 'files-side' }), this.#main, el('aside', { className: 'files-inspector' }));
    }
    const body = this.#body;
    const toolbar = this.#toolbar();
    if (body.parentNode !== this.element || toolbar.parentNode !== this.element) this.#replaceContent(toolbar, body);
    body.querySelector(':scope > .files-side')?.replaceWith(this.#sidebar());
    this.#fillMain(this.#main!);
    body.querySelector(':scope > .files-inspector')?.replaceWith(this.#inspector());
    panes.forEach((sel, i) => {
      const pane = this.element.querySelector(sel);
      if (pane) pane.scrollTop = scroll[i] ?? 0;
    });
    if (active) this.element.querySelector<HTMLElement>(`[data-key="${CSS.escape(active)}"]`)?.focus({ preventScroll: true });
  }

  /**
   * Replaces the view's content, leaving an open dialog where it is: a refresh (a file changed here or in another tab)
   * can come while the player is answering one, and taking it out would lose their answer.
   */
  #replaceContent(...nodes: Node[]): void {
    for (const child of [...this.element.children]) if (!(child instanceof HTMLDialogElement)) child.remove();
    this.element.prepend(...nodes);
  }

  /**
   * The toolbar, made once: its buttons stay under the player's hand through every render (a press on one is lost in
   * WebKit and Firefox if it is replaced mid-press). Only the trail, when the folder changes, and which buttons are
   * enabled change.
   */
  #toolbar(): HTMLElement {
    if (!this.#bar) {
      const buttons = {
        move: button('Move to…', () => void this.move(), { dataset: { key: 'move' } }),
        download: button('Download', () => void this.download(), { dataset: { key: 'download' } }),
        rename: button('Rename…', () => void this.rename(), { dataset: { key: 'rename' } }),
        remove: button('Delete…', () => void this.remove(), { dataset: { key: 'delete' } }),
      };
      const root = el('div', { className: 'files-toolbar' }, el('nav', { className: 'files-path' }), el('span', { className: 'files-spacer' }),
        button('Import…', () => this.importPicked(), { className: 'sm-btn sm-btn--primary files-btn', dataset: { key: 'import' } }),
        button('New folder…', () => void this.newFolder(), { dataset: { key: 'mkdir' } }),
        buttons.move, buttons.download, buttons.rename, buttons.remove);
      root.setAttribute('role', 'toolbar');
      root.setAttribute('aria-label', 'Files');
      this.#bar = { root, buttons, folder: null };
    }
    const bar = this.#bar;
    if (bar.folder !== this.#folder) {
      bar.root.querySelector(':scope > .files-path')?.replaceWith(this.#trail());
      bar.folder = this.#folder;
    }
    const s = this.selected;
    bar.buttons.move.disabled = !s;
    bar.buttons.download.disabled = s?.kind !== 'file';
    bar.buttons.rename.disabled = !s;
    bar.buttons.remove.disabled = !s;
    return bar.root;
  }

  #trail(): HTMLElement {
    // The breadcrumb trail: every folder from This browser down to the open one. Each one above the open folder is a
    // link back up to it; the open folder ends the trail. "Up one folder" goes to the folder above.
    const trail = el('ol', { className: 'files-trail' });
    const parts = this.#folder.split('/').filter(Boolean);
    const paths = ['/', ...parts.map((_, i) => '/' + parts.slice(0, i + 1).join('/'))];
    paths.forEach((path, i) => {
      const last = i === paths.length - 1;
      const name = path === '/' ? 'This browser' : nameOf(path);
      const item = el('li', { className: 'files-trail-item' });
      if (last) {
        const here = el('span', { className: 'files-crumb-here' }, name);
        here.setAttribute('aria-current', 'location');
        item.append(here);
      } else item.append(button(name, () => this.openFolder(path), { className: 'files-crumb', dataset: { key: `crumb:${path}` } }));
      trail.append(item);
    });
    const up = button('↑', () => this.openFolder(parentOf(this.#folder)), { className: 'sm-btn sm-icon-btn files-up', disabled: this.#folder === '/', title: 'Up one folder', dataset: { key: 'up' } });
    up.setAttribute('aria-label', 'Up one folder');
    const where = el('nav', { className: 'files-path' }, up, trail);
    where.setAttribute('aria-label', 'Breadcrumb');
    return where;
  }

  #sidebar(): HTMLElement {
    const side = el('div', { className: 'files-side' });

    // Filters: toggles, any number on. Each count is the files of that kind in the open folder.
    const kinds = el('div', { className: 'files-side-group' }, el('p', { className: 'sm-label files-side-label', id: 'files-filters-label' }, 'Filters'));
    kinds.setAttribute('role', 'group');
    kinds.setAttribute('aria-labelledby', 'files-filters-label');
    for (const k of KINDS) {
      const count = this.#entries.filter((e) => e.kind === 'file' && this.kindOf(e.path) === k).length;
      const b = button('', () => this.toggleFilter(k), { className: 'files-place files-filter', dataset: { key: `filter:${k}` } });
      b.append(el('span', { className: 'files-check' }, this.#filters.has(k) ? '✓' : ''), el('span', { className: 'files-filter-name' }, KIND_NAMES[k].plural), el('span', { className: 'files-count' }, String(count)));
      b.setAttribute('aria-pressed', String(this.#filters.has(k)));
      b.setAttribute('aria-label', `${KIND_NAMES[k].plural}, ${count} here`);
      kinds.append(b);
    }
    kinds.append(button('Show all files', () => this.clearFilters(), { className: 'files-place', disabled: !this.#filters.size, dataset: { key: 'filter:none' } }));

    const info = this.#storage;
    const used = info?.usage ?? 0;
    const quota = info?.quota ?? 0;
    const meter = el('div', { className: 'files-meter' }, el('div', { className: 'files-meter-fill' }));
    meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-label', 'Storage used');
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', String(quota));
    meter.setAttribute('aria-valuenow', String(used));
    (meter.firstElementChild as HTMLElement).style.width = quota ? `${Math.min(100, (used / quota) * 100)}%` : '0';
    const storage = el('div', { className: 'files-storage' },
      el('p', { className: 'sm-label files-side-label' }, 'Storage'),
      meter,
      el('p', { className: 'files-storage-text' }, info?.quota !== undefined ? `${formatBytes(used)} used of ${formatBytes(quota)}` : 'Space used is not known'),
      el('p', { className: 'files-storage-text' }, info?.persisted ? '✓ Files are kept' : 'The browser may clear these files when space runs low.'),
      info?.persisted ? null : button('Keep my files', () => void this.keepFiles(), { dataset: { key: 'persist' } }));

    side.append(kinds, storage);
    return side;
  }

  #columns(): Column[] {
    const name: Column = { label: 'Name', key: 'name', cell: (e) => e.name };
    const size: Column = { label: 'Size', key: 'size', numeric: true, cell: (e) => (e.kind === 'file' ? formatBytes(e.size) : '—') };
    const modified: Column = { label: 'Modified', key: 'modified', cell: (e) => (e.lastModified ? dateFormat.format(e.lastModified) : '—') };
    const kind: Column = { label: 'Kind', cell: (e) => (e.kind === 'directory' ? 'Folder' : (() => { const k = this.kindOf(e.path); return k ? KIND_NAMES[k].one : 'Not recognised'; })()) };
    const extra: Column[] = [];
    // A Network column whenever networks are shown.
    if (this.#visible().some((e) => this.kindOf(e.path) === 'weights')) {
      extra.push({ label: 'Network', cell: (e) => { if (this.kindOf(e.path) !== 'weights') return ''; const w = parseWeightsName(e.name); return w ? `b${w.blocks}c${w.channels}${w.kind}` : '—'; } });
    }
    // The SGF's own columns whenever games or problems are shown.
    if (this.#visible().some((e) => isGameKind(this.kindOf(e.path)))) {
      for (const c of GAME_COLUMNS) {
        extra.push({ label: c.label, key: c.field, ...(c.numeric ? { numeric: true } : {}), cell: (e) => { const s = this.#summary(e); return s ? c.text(s.info) : ''; } });
      }
    }
    return [name, kind, ...extra, size, modified];
  }

  #sorted(): FileEntry[] {
    const { key, descending } = this.#sort;
    const game = GAME_COLUMNS.find((c) => c.field === key);
    const value = (e: FileEntry): string | number | undefined => {
      if (game) {
        const s = this.#summary(e);
        const v = s ? game.value(s.info) : undefined;
        return v === '' || v === -1 || v === -Infinity ? undefined : v;
      }
      return key === 'size' ? e.size ?? -1 : key === 'modified' ? e.lastModified ?? 0 : e.name.toLowerCase();
    };
    return [...this.#visible()].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
      const x = value(a);
      const y = value(b);
      // Files without a value stay last whichever way the column is sorted; ties go by name.
      if (x === undefined || y === undefined) return compare(x, y) || compare(a.name.toLowerCase(), b.name.toLowerCase());
      const c = compare(x, y) || (game ? compare(a.name.toLowerCase(), b.name.toLowerCase()) : 0);
      return descending ? -c : c;
    });
  }

  /** The main pane, made once: its drop handlers stay, and a table it keeps stays in place (`#fillMain`). */
  #newMain(): HTMLElement {
    const main = el('div', { className: 'files-main' });
    main.addEventListener('dragover', (e) => {
      e.preventDefault();
      main.classList.add('files-drop');
    });
    main.addEventListener('dragleave', () => main.classList.remove('files-drop'));
    main.addEventListener('drop', (e) => {
      e.preventDefault();
      main.classList.remove('files-drop');
      const files = filesFromDrop(e.dataTransfer);
      if (files.length) void this.import(files);
    });
    return main;
  }

  /**
   * Fills the main pane: what changed is replaced, and the table is rebuilt only when what it shows has changed. A
   * refresh can come while the player presses a row (a move sets off three), and WebKit sends no click or double-click
   * when the pressed element leaves the page, so the rows stay unless they must change.
   */
  #fillMain(main: HTMLElement): void {
    const before: Node[] = [];
    if (this.#error) {
      const error = el('p', { className: 'files-error' }, `✗ ${this.#error}`);
      error.setAttribute('role', 'alert');
      before.push(error);
    }
    if (this.#messages.length) {
      const list = el('ul', { className: 'files-messages' }, ...this.#messages.map((m) => el('li', { className: m.ok ? 'files-ok' : 'files-refused' }, `${m.ok ? '✓' : '✗'} ${m.text}`)));
      list.setAttribute('role', 'status');
      before.push(list);
    }
    before.push(el('div', { className: 'files-task-host' }));
    const wrap = this.#tableWrap();
    const after: Node[] = [];
    const on = KINDS.filter((k) => this.#filters.has(k)).map((k) => KIND_NAMES[k].plural.toLowerCase());
    if (!this.#entries.length) after.push(el('p', { className: 'files-note' }, 'This folder is empty.'));
    else if (!this.#visible().length) after.push(el('p', { className: 'files-note' }, `Nothing here matches the filters (${on.join(', ')}).`));
    after.push(el('p', { className: 'files-note' }, `Import files, or drop them here, to put them in this folder. Each file’s kind is worked out from the file. ${ACCEPTED}`));
    for (const child of [...main.children]) if (child !== wrap) child.remove();
    if (wrap.parentNode !== main) main.append(wrap);
    wrap.before(...before);
    wrap.after(...after);
    this.#markSelected();
    queueMicrotask(() => this.#renderTask());
  }

  /** The table of the open folder: the one shown, if nothing it shows has changed, else a new one. */
  #tableWrap(): HTMLElement {
    const cols = this.#columns();
    const sorted = this.#sorted();
    const on = KINDS.filter((k) => this.#filters.has(k)).map((k) => KIND_NAMES[k].plural.toLowerCase());
    const caption = `Contents of ${folderName(this.#folder)}${on.length ? `, showing ${on.join(' and ')}` : ''}`;
    // The selected row is marked in place (`#markSelected`), so choosing a row doesn't rebuild the rows.
    const key = JSON.stringify([caption, this.#sort, cols.map((c) => c.label), sorted.map((e) => [e.path, e.kind, ...cols.map((c) => c.cell(e))])]);
    if (this.#table?.key === key) return this.#table.wrap;
    const head = el('tr', {}, ...cols.map((c) => {
      const th = el('th', { scope: 'col', className: c.numeric ? 'files-num' : '' });
      if (c.key) {
        const on = this.#sort.key === c.key;
        th.setAttribute('aria-sort', on ? (this.#sort.descending ? 'descending' : 'ascending') : 'none');
        th.append(button(`${c.label}${on ? (this.#sort.descending ? ' ↓' : ' ↑') : ''}`, () => this.sortBy(c.key as SortKey), { className: 'files-sort', dataset: { key: `sort:${c.key}` } }));
      } else th.textContent = c.label;
      return th;
    }));
    const body = el('tbody');
    for (const e of sorted) {
      const selected = e.path === this.#selected;
      const tr = el('tr', { className: selected ? 'files-row files-selected' : 'files-row', dataset: { path: e.path } });
      tr.setAttribute('aria-selected', String(selected));
      cols.forEach((c, i) => {
        const td = el('td', { className: c.numeric ? 'files-num' : '' });
        if (i === 0) {
          const name = button(`${e.kind === 'directory' ? '📁︎ ' : ''}${e.name}`, () => {
            if (e.kind === 'directory' && this.#selected === e.path) this.openFolder(e.path);
            else {
              this.#select(e.path);
              void this.#loadHeader(e);
            }
          }, { className: 'files-name', dataset: { key: `row:${e.path}` } });
          name.setAttribute('aria-label', `${e.kind === 'directory' ? 'Folder' : 'File'} ${e.name}`);
          name.addEventListener('dblclick', () => e.kind === 'directory' && this.openFolder(e.path));
          name.addEventListener('keydown', (k) => {
            if (k.key === 'Enter' && e.kind === 'directory') {
              k.preventDefault();
              this.openFolder(e.path);
            }
          });
          td.append(name);
        } else td.textContent = c.cell(e);
        tr.append(td);
      });
      body.append(tr);
    }
    const table = el('table', { className: 'files-table' }, el('caption', { className: 'files-caption' }, caption), el('thead', {}, head), body);
    const wrap = el('div', { className: 'files-table-wrap' }, table);
    this.#table = { key, wrap };
    return wrap;
  }

  /**
   * Selects a row without rebuilding the list: only the highlight, the toolbar and the inspector change, so the rows
   * stay exactly where they are under the pointer (a double-click's second click lands on the same row).
   */
  #select(path: string): void {
    this.#selected = path;
    this.#markSelected();
    this.#toolbar();
    this.element.querySelector('.files-inspector')?.replaceWith(this.#inspector());
    this.#onChange();
  }

  /** Marks the selected row, and only it. */
  #markSelected(): void {
    for (const tr of this.element.querySelectorAll<HTMLTableRowElement>('tbody tr')) {
      const on = tr.dataset['path'] === this.#selected;
      tr.classList.toggle('files-selected', on);
      tr.setAttribute('aria-selected', String(on));
    }
  }

  #renderTask(): void {
    const host = this.element.querySelector<HTMLElement>('.files-task-host');
    if (!host) return;
    const t = this.#task;
    if (!t) {
      host.replaceChildren();
      return;
    }
    const pct = t.size ? Math.round((t.written / t.size) * 100) : 0;
    const bar = el('div', { className: 'files-meter' }, el('div', { className: 'files-meter-fill' }));
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', `Importing ${t.name}`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(pct));
    (bar.firstElementChild as HTMLElement).style.width = `${pct}%`;
    const status = el('div', { className: 'files-task' },
      el('p', {}, el('strong', {}, 'Importing '), `${t.name || '…'}${t.count > 1 ? ` (${t.index + 1} of ${t.count})` : ''} · ${formatBytes(t.written)} of ${formatBytes(t.size)}`),
      bar,
      button('Cancel', () => t.abort.abort(), { dataset: { key: 'cancel-import' } }));
    status.setAttribute('role', 'status');
    host.replaceChildren(status);
  }

  async #loadHeader(e: FileEntry): Promise<void> {
    if (e.kind !== 'file' || this.kindOf(e.path) !== 'weights' || this.#header.has(e.path) || !this.#store) return;
    try {
      this.#header.set(e.path, await readWeightsHeader(await this.#store.read(e.path)));
    } catch (err) {
      this.#header.set(e.path, err instanceof Error ? err.message : String(err));
    }
    if (this.#selected === e.path) this.element.querySelector('.files-inspector')?.replaceWith(this.#inspector());
  }

  async #loadPreview(e: FileEntry): Promise<void> {
    const stamp = stampOf(e);
    const key = `${e.path}\n${stamp}`;
    if (e.kind !== 'file' || !isGameKind(this.kindOf(e.path)) || this.#previews.get(e.path)?.stamp === stamp || !this.#store || this.#previewing.has(key)) return;
    this.#previewing.add(key);
    try {
      this.#previews.set(e.path, { stamp, value: readGamePreview(new Uint8Array(await (await this.#store.read(e.path)).arrayBuffer())) });
    } catch (err) {
      this.#previews.set(e.path, { stamp, error: err instanceof Error ? err.message : String(err) });
    } finally {
      this.#previewing.delete(key);
    }
    if (this.#selected === e.path) this.element.querySelector('.files-inspector')?.replaceWith(this.#inspector());
  }

  // The game's own rows in the inspector: its information as the SGF gives it, `RU[]` beside its rule set, and what
  // reading it noticed.
  #gameRows(e: FileEntry): [string, string | Node][] {
    const rows: [string, string | Node][] = [];
    const read = this.#summaries.get(e.path);
    if (read?.error) return [['Game information', `Not read: ${read.error}`]];
    const summary = this.#summary(e);
    if (!summary) return [['Game information', 'Reading…']];
    const { info } = summary;
    const preview = this.#previews.get(e.path);
    const p = preview?.stamp === stampOf(e) ? preview.value : undefined;
    if (p && p.games > 1) rows.push(['Games in the file', `${p.games}; the first is shown`]);
    const add = (label: string, value: string | undefined) => value && rows.push([label, value]);
    add('Black', [info.PB, info.BR && `(${info.BR})`].filter(Boolean).join(' '));
    add('White', [info.PW, info.WR && `(${info.WR})`].filter(Boolean).join(' '));
    add('Result', info.RE?.text);
    add('Date', info.DT);
    add('Time', timeText(info));
    const rules = rulesText(info);
    rows.push(['Rules', rules.known ? rules.text : el('span', { className: 'files-flag' }, `✗ ${rules.text}`)]);
    add('Komi', info.KM === undefined ? undefined : String(info.KM));
    add('Handicap', info.HA === undefined ? undefined : String(info.HA));
    add('Event', info.EV);
    add('Place', info.PC);
    if (info.unreadable.length) rows.push(['Not readable', info.unreadable.join(', ')]);
    if (p) rows.push(['Moves', `${p.moves} on a ${p.board.width}×${p.board.height} board`]);
    const warnings = [...summary.warnings, ...(p?.warnings ?? [])];
    if (warnings.length) rows.push(['Read with warnings', el('ul', { className: 'files-warnings' }, ...[...new Set(warnings)].map((w) => el('li', {}, w)))]);
    return rows;
  }

  // The board preview: the main line, drawn by the goban kit without coordinates or input, at its last position, with
  // controls to play it through. Where the player has stepped to is kept while the file stays the same.
  #preview(e: FileEntry): HTMLElement | null {
    const read = this.#previews.get(e.path);
    if (!read || read.stamp !== stampOf(e)) {
      // Read once the inspector is in the page; it is drawn again when the preview is ready.
      queueMicrotask(() => void this.#loadPreview(e));
      return null;
    }
    if (read.error) return el('p', { className: 'files-note' }, `No board preview: ${read.error}`);
    const p = read.value!;
    const last = p.positions.length - 1;
    const key = `${e.path}\n${read.stamp}`;
    const rules = p.assumedRules ? ', played under Japanese rules as the file’s rules are unknown' : '';
    const view = new GobanView(document, { coordinates: false, interactive: false });
    const caption = el('p', { className: 'files-preview-caption' });
    caption.setAttribute('aria-live', 'polite');
    const steps: [string, string, (i: number) => number][] = [
      ['⏮', 'First position', () => 0],
      ['◀', 'Back one move', (i) => Math.max(0, i - 1)],
      ['▶', 'Forward one move', (i) => Math.min(last, i + 1)],
      ['⏭', 'Last position', () => last],
    ];
    const buttons = steps.map(([icon, label, to]) => {
      const b = button(icon, () => show(to(this.#steps.get(key) ?? last)), { className: 'sm-btn sm-icon-btn files-step', title: label, dataset: { key: `step:${label}` } });
      b.setAttribute('aria-label', label);
      return b;
    });
    const show = (i: number) => {
      this.#steps.set(key, i);
      const at = p.positions[i]!;
      view.configure({ coordinates: false, interactive: false, label: `Board preview: the position after ${at.moveNumber} moves, ${at.board.width} by ${at.board.height}${rules}` });
      view.update({ board: at.board, ...(at.lastMove ? { lastMove: at.lastMove } : {}) });
      caption.textContent = `Move ${at.moveNumber} of ${p.moves} · Captured by Black: ${at.board.captures.W}, by White: ${at.board.captures.B}`;
      buttons.forEach((b, n) => (b.disabled = n < 2 ? i === 0 : i === last));
    };
    show(Math.min(this.#steps.get(key) ?? last, last));
    const box = el('div', { className: 'files-preview' }, view.element);
    box.style.setProperty('--files-preview-aspect', String(p.board.width / p.board.height));
    const controls = el('div', { className: 'files-steps' }, ...buttons);
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Play through the game');
    return el('div', { className: 'files-preview-block' }, box, controls, caption);
  }

  /** Whether a file is a game Review can open. */
  #reviewable(e: FileEntry | null): e is FileEntry {
    return !!e && e.kind === 'file' && this.kindOf(e.path) === 'game';
  }

  #openReview(): void {
    const s = this.selected;
    if (this.#reviewable(s)) this.#options.openReview?.(s.path);
  }

  /** Whether an entry opens in Problems: a problem file, or a folder with a problem file in it or its folders. */
  #solvable(e: FileEntry | null): e is FileEntry {
    if (!e) return false;
    if (e.kind === 'file') return this.kindOf(e.path) === 'problem';
    return Object.entries(this.#catalog.files).some(([path, entry]) => entry.kind === 'problem' && path.startsWith(`${e.path}/`));
  }

  #openProblems(): void {
    const s = this.selected;
    if (this.#solvable(s)) this.#options.openProblems?.(s.path);
  }

  #kindControl(e: FileEntry): Node {
    const kind = this.kindOf(e.path);
    if (!kind) return document.createTextNode('Not recognised');
    const by = this.#catalog.files[e.path]?.by;
    const note = by === 'player' ? 'Chosen by you.' : `Worked out from the file.${this.#why.get(e.path) ? ` ${this.#why.get(e.path)}` : ''}`;
    if (kind !== 'game' && kind !== 'problem') return el('span', {}, KIND_NAMES[kind].one, el('span', { className: 'files-kind-note' }, note));
    const group = el('div', { className: 'sm-segmented files-kind' });
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Kind');
    for (const k of ['game', 'problem'] as const) {
      const b = el('button', { type: 'button', textContent: KIND_NAMES[k].one, dataset: { key: `set-kind:${k}` } });
      b.setAttribute('aria-pressed', String(kind === k));
      b.addEventListener('click', () => kind !== k && void this.setKind(e.path, k));
      group.append(b);
    }
    return el('div', {}, group, el('span', { className: 'files-kind-note' }, note));
  }

  #inspector(): HTMLElement {
    const aside = el('aside', { className: 'files-inspector' });
    aside.setAttribute('aria-label', 'Details');
    const e = this.selected;
    if (!e) {
      aside.append(el('p', { className: 'files-note' }, 'Select a file to see its details.'));
      return aside;
    }
    const rows: [string, string | Node][] = [];
    if (e.kind === 'directory') rows.push(['Kind', 'Folder']);
    else {
      rows.push(['Kind', this.#kindControl(e)]);
      rows.push(['Size', (e.size ?? 0) < 1024 ? formatBytes(e.size) : `${formatBytes(e.size)} (${grouped(e.size ?? 0)} bytes)`]);
      if (e.lastModified) rows.push(['Modified', dateFormat.format(e.lastModified)]);
      if (isGameKind(this.kindOf(e.path))) rows.push(...this.#gameRows(e));
      if (this.kindOf(e.path) === 'problem') rows.push(['Progress', fileProgressText(this.#progress, e.path) ?? 'Not tried in Problems']);
      if (this.kindOf(e.path) === 'weights') {
        const w = parseWeightsName(e.name);
        if (w) {
          rows.push(['Training run', w.run]);
          rows.push(['Network', describeNetwork(w)]);
          rows.push(['Training samples (s)', grouped(w.samples)]);
          rows.push(['Training data rows (d)', grouped(w.dataRows)]);
          rows.push(['Format', w.format === 'binary' ? 'Binary, gzip' : 'Text, gzip']);
        }
        const h = this.#header.get(e.path);
        if (typeof h === 'object') {
          rows.push(['Model version', String(h.modelVersion)]);
          if (h.humanNetwork) rows.push(['Human network', 'Yes: it plays like a player of a chosen rank. In Engines, run it beside a main network, or alone.']);
        }
        else if (typeof h === 'string') rows.push(['Model version', `Not read: ${h}`]);
      }
      const sum = this.#checksums.get(e.path);
      rows.push(['SHA-256', sum ? el('code', { className: 'files-hash' }, sum) : button('Compute', () => void this.computeChecksum(e.path), { dataset: { key: 'checksum' } })]);
    }
    rows.push(['Folder', folderName(parentOf(e.path))]);
    const dl = el('dl', { className: 'files-details' });
    for (const [k, v] of rows) dl.append(el('dt', {}, k), el('dd', {}, v));
    const review = this.#options.openReview && this.#reviewable(e)
      ? el('div', { className: 'files-inspector-actions' }, button('Open in Review', () => this.#openReview(), { className: 'sm-btn sm-btn--primary files-btn', dataset: { key: 'review' } }))
      : this.#options.openProblems && this.#solvable(e)
        ? el('div', { className: 'files-inspector-actions' }, button('Open in Problems', () => this.#openProblems(), { className: 'sm-btn sm-btn--primary files-btn', dataset: { key: 'problems' } }))
        : '';
    aside.append(el('h3', { className: 'files-inspector-title' }, nameOf(e.path)), review, this.#preview(e) ?? '', dl);
    return aside;
  }
}
