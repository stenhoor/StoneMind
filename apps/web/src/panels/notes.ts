// The notes panel (build plan, Milestone 5, step 5): the notes on the move shown, kept in the SGF's comment (`C[]`) of
// its node, so they are saved with the game (Review's Save, or Play's game in Files).
//
// - **Read** shows the notes' Markdown (`markdown.ts`, our own reader of the subset the toolbar writes). Board points
//   written in the text, such as Q11, are chips: pressing one marks the point on the goban, and pressing it again, or
//   showing another move, clears the mark.
// - **Edit** is a text area, with a toolbar for heading, bold, italic and list items, and for inserting the point of the
//   move shown. Read and Edit are a toggle, never side by side (Interface Design, decided 2026-11-27).
// - What is typed goes into the comment shortly after typing stops, when the text area loses focus, when Read is chosen
//   and when another move is shown. Until then it is held with the node's route in the tree, which a move added
//   meanwhile (Play's opponent) leaves as it is.
import type { Point } from '@stonemind/goban';
import type { GameSession } from '@stonemind/session';
import { type Block, type Format, type Inline, format, insert, nameOf, readNotes } from './markdown.js';

/** Where the panel finds the game, and the goban it marks points on. */
export interface NotesSource extends EventTarget {
  readonly gameSession: GameSession | null;
  markPoint?(point: Point | null): void;
}

export interface NotesPanelOptions {
  /** What the panel says before there is a game. */
  readonly empty: string;
}

/** How long after typing stops the notes go into the comment. */
const WRITE_DELAY = 400;

type Mode = 'read' | 'edit';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

/** The node shown, as the panel names it: "Move 12, Black Q16", "After move 12" or "The start". */
export function whereText(session: GameSession): string {
  if (session.current === session.index.root) return 'The start';
  const played = session.move();
  const number = session.history().moveNumber;
  if (!played) return `After move ${number}`;
  const who = played.color === 'B' ? 'Black' : 'White';
  return `Move ${number}, ${who} ${played.move === 'pass' ? 'passes' : nameOf(played.move, session.size)}`;
}

export class NotesPanel {
  readonly element: HTMLElement;
  #source: NotesSource;
  /** The session drawn; undefined until the first bind, so that one always sets the panel up. */
  #session: GameSession | null | undefined = undefined;
  #unwatch: (() => void) | null = null;
  #mode: Mode = 'read';
  #note: HTMLElement;
  #body: HTMLElement;
  #where: HTMLElement;
  #toggle: Record<Mode, HTMLButtonElement>;
  #read: HTMLElement;
  #edit: HTMLElement;
  #text: HTMLTextAreaElement;
  #insert: HTMLButtonElement;
  /** The route of the node the text area holds the notes of. */
  #editing: number[] | null = null;
  /** Typed notes not yet in the comment. */
  #pending: { route: number[]; text: string } | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Writing the comment: the session's events that follow are the panel's own. */
  #writing = false;
  #marked: Point | null = null;

  constructor(source: NotesSource, options: NotesPanelOptions) {
    this.#source = source;
    this.#note = el('p', 'sm-secondary notes-note', options.empty);
    this.#where = el('p', 'sm-secondary notes-where');
    const toggle = el('div', 'sm-segmented notes-toggle');
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Notes view');
    this.#toggle = { read: el('button', '', 'Read'), edit: el('button', '', 'Edit') };
    for (const mode of ['read', 'edit'] as const) {
      const b = this.#toggle[mode];
      b.type = 'button';
      b.addEventListener('click', () => this.#setMode(mode, true));
      toggle.append(b);
    }
    const head = el('div', 'notes-head');
    head.append(this.#where, toggle);

    this.#read = el('div', 'notes-read');
    this.#read.addEventListener('click', this.#chip);

    const tools = el('div', 'notes-tools');
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', 'Format');
    const tool = (label: string, act: () => void) => {
      const b = el('button', 'sm-btn notes-tool', label);
      b.type = 'button';
      // A press keeps the text area's focus and selection.
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', act);
      tools.append(b);
      return b;
    };
    for (const [label, kind] of [['Heading', 'heading'], ['Bold', 'bold'], ['Italic', 'italic'], ['List', 'list']] as const) {
      tool(label, () => this.#format(kind));
    }
    this.#insert = tool('Insert point', () => this.#insertPoint());
    this.#text = el('textarea', 'notes-text');
    this.#text.setAttribute('aria-label', 'Notes');
    this.#text.spellcheck = true;
    this.#text.addEventListener('input', () => this.#typed());
    this.#text.addEventListener('blur', () => this.#write());
    this.#edit = el('div', 'notes-edit');
    this.#edit.append(tools, this.#text);

    this.#body = el('div', 'notes-body');
    this.#body.append(head, this.#read, this.#edit);
    this.element = el('div', 'notes-panel');
    this.element.append(this.#note, this.#body);
    source.addEventListener('change', this.#bind);
    this.#setMode('read', false);
    this.#bind();
  }

  /** The panel has left the workspace (closed): the notes are written, and the point it marked cleared. */
  leave(): void {
    this.#write();
    this.#mark(null);
  }

  dispose(): void {
    this.leave();
    this.#unwatch?.();
    this.#source.removeEventListener('change', this.#bind);
  }

  // ------------------------------------------------------------------ the session

  #bind = (): void => {
    const session = this.#source.gameSession;
    if (session === this.#session) return;
    this.#write();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#session = session;
    this.#marked = null;
    this.#note.hidden = session !== null;
    this.#body.hidden = session === null;
    if (!session) return;
    const tree = () => {
      if (this.#writing) return;
      // Another change of the tree: the notes shown are read again, unless the player is typing them.
      if (this.#mode === 'read') this.#show();
    };
    const current = () => {
      this.#write();
      this.#mark(null);
      this.#show();
    };
    session.addEventListener('tree', tree);
    session.addEventListener('current', current);
    this.#unwatch = () => {
      session.removeEventListener('tree', tree);
      session.removeEventListener('current', current);
    };
    this.#show();
  };

  /** Shows the notes of the node shown, as the mode has them. */
  #show(): void {
    const s = this.#session;
    if (!s) return;
    this.#where.textContent = whereText(s);
    const played = s.move();
    const point = played && played.move !== 'pass' ? nameOf(played.move, s.size) : null;
    this.#insert.textContent = point ? `Insert ${point}` : 'Insert point';
    this.#insert.disabled = !point;
    const text = s.comment();
    if (this.#mode === 'edit') {
      this.#editing = s.index.route(s.current);
      if (this.#text.value !== text) this.#text.value = text;
      return;
    }
    this.#editing = null;
    this.#read.replaceChildren(...this.#render(readNotes(text, s.size)));
    if (!text.trim()) this.#read.append(el('p', 'sm-secondary notes-none', 'No notes on this move.'));
    this.#pressed();
  }

  #setMode(mode: Mode, chosen: boolean): void {
    if (mode !== this.#mode) this.#write();
    this.#mode = mode;
    for (const m of ['read', 'edit'] as const) this.#toggle[m].setAttribute('aria-pressed', String(m === mode));
    this.#read.hidden = mode !== 'read';
    this.#edit.hidden = mode !== 'edit';
    if (mode === 'edit') this.#mark(null);
    this.#show();
    if (chosen && mode === 'edit') this.#text.focus();
  }

  // ------------------------------------------------------------------ editing

  #typed(): void {
    if (!this.#editing) return;
    this.#pending = { route: this.#editing, text: this.#text.value };
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#write(), WRITE_DELAY);
  }

  /** Puts typed notes into their node's comment. */
  #write(): void {
    clearTimeout(this.#timer);
    const pending = this.#pending;
    this.#pending = null;
    const s = this.#session;
    if (!pending || !s) return;
    const id = s.index.follow(pending.route);
    if (id === undefined) return;
    this.#writing = true;
    try {
      s.setComment(pending.text.trim() === '' ? '' : pending.text, id);
    } finally {
      this.#writing = false;
    }
  }

  #apply(edit: { text: string; start: number; end: number }): void {
    this.#text.value = edit.text;
    this.#text.focus();
    this.#text.setSelectionRange(edit.start, edit.end);
    this.#typed();
  }

  #format(kind: Format): void {
    const t = this.#text;
    this.#apply(format(t.value, t.selectionStart, t.selectionEnd, kind));
  }

  #insertPoint(): void {
    const s = this.#session;
    const played = s?.move();
    if (!s || !played || played.move === 'pass') return;
    const t = this.#text;
    this.#apply(insert(t.value, t.selectionStart, t.selectionEnd, nameOf(played.move, s.size)));
  }

  // ------------------------------------------------------------------ reading

  #render(blocks: readonly Block[]): HTMLElement[] {
    return blocks.map((b) => {
      if (b.kind === 'heading') return this.#inline(el(b.level === 1 ? 'h3' : b.level === 2 ? 'h4' : 'h5', 'notes-heading'), b.children);
      if (b.kind === 'paragraph') return this.#inline(el('p'), b.children);
      const list = el(b.ordered ? 'ol' : 'ul');
      for (const item of b.items) list.append(this.#inline(el('li'), item));
      return list;
    });
  }

  #inline<E extends HTMLElement>(into: E, parts: readonly Inline[]): E {
    for (const part of parts) {
      if (part.kind === 'text') into.append(part.text);
      else if (part.kind === 'break') into.append(el('br'));
      else if (part.kind === 'strong') into.append(this.#inline(el('strong'), part.children));
      else if (part.kind === 'em') into.append(this.#inline(el('em'), part.children));
      else {
        const chip = el('button', 'sm-chip notes-chip', part.name);
        chip.type = 'button';
        chip.dataset['x'] = String(part.point.x);
        chip.dataset['y'] = String(part.point.y);
        chip.title = `Mark ${part.name} on the board`;
        into.append(chip);
      }
    }
    return into;
  }

  #chip = (e: MouseEvent): void => {
    const chip = (e.target as Element).closest?.('.notes-chip');
    if (!(chip instanceof HTMLElement)) return;
    const point = { x: Number(chip.dataset['x']), y: Number(chip.dataset['y']) };
    const same = this.#marked?.x === point.x && this.#marked?.y === point.y;
    this.#mark(same ? null : point);
  };

  #mark(point: Point | null): void {
    if (point?.x === this.#marked?.x && point?.y === this.#marked?.y) return;
    this.#marked = point;
    this.#source.markPoint?.(point);
    this.#pressed();
  }

  /** Every chip of the point marked is pressed. */
  #pressed(): void {
    const m = this.#marked;
    for (const chip of this.#read.querySelectorAll<HTMLElement>('.notes-chip')) {
      chip.setAttribute('aria-pressed', String(!!m && chip.dataset['x'] === String(m.x) && chip.dataset['y'] === String(m.y)));
    }
  }
}
