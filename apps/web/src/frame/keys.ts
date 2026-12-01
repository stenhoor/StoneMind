// The player's keys (the owner's decision, 2026-12-01): each of the app's key actions has a key the player can change in
// Settings, or none. Free of the DOM, so it can be tested with node --test.
//
// - **A key** is written as its modifiers (Ctrl, Alt, Shift, Meta, in that order) and the key's name, joined by "+":
//   "Shift+ArrowLeft", "Home", "Ctrl+K". A single character is upper case. It is read from a keydown event's `key`, so
//   it follows the keyboard's layout.
// - **The standard keys:** Shift and the arrows move through a game's tree, so the arrows alone stay with the board,
//   which moves its cursor with them to place a stone by keyboard (the owner's decision, 2026-12-01); Home and End go to
//   the start and the end of the line.
// - **Keys the app keeps:** the digits 1 to 9 (workspaces), Tab and Escape (focus, closing), and the keys the board
//   uses when it has focus (the arrows, Enter, Space) can't be given to an action.

export type KeyAction = 'game.back' | 'game.forward' | 'game.previousVariation' | 'game.nextVariation' | 'game.start' | 'game.end';

export interface KeyActionInfo {
  readonly id: KeyAction;
  /** What the action does, as Settings lists it. */
  readonly name: string;
}

/** The actions, in Settings' order. */
export const KEY_ACTIONS: readonly KeyActionInfo[] = [
  { id: 'game.back', name: 'Back one move' },
  { id: 'game.forward', name: 'Forward one move' },
  { id: 'game.previousVariation', name: 'Previous variation' },
  { id: 'game.nextVariation', name: 'Next variation' },
  { id: 'game.start', name: 'Start of the game' },
  { id: 'game.end', name: 'End of the line' },
];

/** Each action's key, or null for none. */
export type Keymap = Readonly<Record<KeyAction, string | null>>;

export const STANDARD_KEYS: Keymap = {
  'game.back': 'Shift+ArrowLeft',
  'game.forward': 'Shift+ArrowRight',
  'game.previousVariation': 'Shift+ArrowUp',
  'game.nextVariation': 'Shift+ArrowDown',
  'game.start': 'Home',
  'game.end': 'End',
};

/** What a keydown event needs to give its key. */
export interface KeyPress {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
}

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock', 'Fn', 'OS', 'Dead', 'Unidentified', 'Process']);

/** A key press as a key ("Shift+ArrowLeft"), or null for a modifier pressed alone (or a key with no name). */
export function keyOf(e: KeyPress): string | null {
  if (!e.key || MODIFIER_KEYS.has(e.key)) return null;
  const name = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', name].filter(Boolean).join('+');
}

const NAMES: Readonly<Record<string, string>> = {
  ArrowLeft: 'Left arrow',
  ArrowRight: 'Right arrow',
  ArrowUp: 'Up arrow',
  ArrowDown: 'Down arrow',
  PageUp: 'Page Up',
  PageDown: 'Page Down',
};

/** A key as Settings shows it: "Shift+Left arrow". */
export function keyText(key: string): string {
  // The modifiers are a prefix; the rest is the key's name, which may itself be "+".
  const [, modifiers = '', name = key] = /^((?:(?:Ctrl|Alt|Shift|Meta)\+)*)(.+)$/.exec(key) ?? [];
  return `${modifiers}${NAMES[name] ?? name}`;
}

/** Why a key can't be given to an action, or undefined if it can. */
export function keptKey(key: string): string | undefined {
  if (/^[1-9]$/.test(key)) return 'The keys 1 to 9 show workspaces.';
  if (key === 'Tab' || key === 'Shift+Tab') return 'Tab moves between controls.';
  if (key === 'Escape') return 'Escape closes apps and questions.';
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'].includes(key)) {
    return 'The board uses it to place a stone by keyboard.';
  }
  return undefined;
}

/** The action a key does, if any. */
export function actionOf(map: Keymap, key: string): KeyAction | undefined {
  return KEY_ACTIONS.find((a) => map[a.id] === key)?.id;
}

export type KeyAssignment = { readonly ok: true; readonly map: Keymap } | { readonly ok: false; readonly why: string };

/** Gives an action a key (or none, with null). A key the app keeps, or one another action has, is refused. */
export function assignKey(map: Keymap, action: KeyAction, key: string | null): KeyAssignment {
  if (key !== null) {
    const kept = keptKey(key);
    if (kept) return { ok: false, why: `${keyText(key)} can’t be used: ${kept}` };
    const other = actionOf(map, key);
    if (other && other !== action) {
      return { ok: false, why: `${keyText(key)} is already ${KEY_ACTIONS.find((a) => a.id === other)!.name}.` };
    }
  }
  return { ok: true, map: { ...map, [action]: key } };
}

/**
 * The keys as saved: JSON of the actions whose key differs from the standard one. What can't be read, an action this
 * version doesn't have, a key the app keeps, or a key given twice, takes the standard key.
 */
export function parseKeymap(text: string | null): Keymap {
  if (!text) return STANDARD_KEYS;
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return STANDARD_KEYS;
  }
  if (typeof saved !== 'object' || saved === null) return STANDARD_KEYS;
  let map = STANDARD_KEYS;
  // Keys set to none first, so a key moved from one action to another isn't refused as taken.
  const entries = Object.entries(saved as Record<string, unknown>).filter(([id]) => KEY_ACTIONS.some((a) => a.id === id));
  for (const [id, key] of entries) if (key === null) map = { ...map, [id]: null };
  for (const [id, key] of entries) {
    if (typeof key !== 'string') continue;
    const done = assignKey(map, id as KeyAction, key);
    if (done.ok) map = done.map;
  }
  return map;
}

/** The keys to save: the actions whose key differs from the standard one, or null if none does. */
export function writeKeymap(map: Keymap): string | null {
  const changed = Object.fromEntries(KEY_ACTIONS.filter((a) => map[a.id] !== STANDARD_KEYS[a.id]).map((a) => [a.id, map[a.id]]));
  return Object.keys(changed).length ? JSON.stringify(changed) : null;
}
