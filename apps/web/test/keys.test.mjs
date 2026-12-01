// The player's keys (src/frame/keys.ts), on the built module: a key press read as a key, the standard keys, giving an
// action a key (refusing the app's own keys and keys already given), and the keys saved and read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY_ACTIONS, STANDARD_KEYS, actionOf, assignKey, keyOf, keyText, keptKey, parseKeymap, writeKeymap } from '../dist/js/frame/keys.js';

const press = (key, mods = {}) => ({ key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods });

test('a key press as a key: modifiers in order, a letter upper case, Space named, a modifier alone none', () => {
  assert.equal(keyOf(press('ArrowLeft', { shiftKey: true })), 'Shift+ArrowLeft');
  assert.equal(keyOf(press('k', { ctrlKey: true, altKey: true, shiftKey: true, metaKey: true })), 'Ctrl+Alt+Shift+Meta+K');
  assert.equal(keyOf(press(' ')), 'Space');
  assert.equal(keyOf(press('Home')), 'Home');
  assert.equal(keyOf(press('Shift', { shiftKey: true })), null);
  assert.equal(keyText('Shift+ArrowLeft'), 'Shift+Left arrow');
  assert.equal(keyText('Ctrl++'), 'Ctrl++');
});

test('the standard keys: Shift and the arrows move through the game, Home and End to its ends; every action has one', () => {
  assert.equal(actionOf(STANDARD_KEYS, 'Shift+ArrowLeft'), 'game.back');
  assert.equal(actionOf(STANDARD_KEYS, 'Shift+ArrowDown'), 'game.nextVariation');
  assert.equal(actionOf(STANDARD_KEYS, 'End'), 'game.end');
  assert.equal(actionOf(STANDARD_KEYS, 'ArrowLeft'), undefined, 'the arrows alone are the board’s');
  for (const a of KEY_ACTIONS) assert.ok(STANDARD_KEYS[a.id], a.id);
  assert.equal(new Set(Object.values(STANDARD_KEYS)).size, KEY_ACTIONS.length, 'no key twice');
});

test('giving an action a key: the app’s own keys and a key already given are refused, saying why; none is a choice', () => {
  for (const kept of ['1', '9', 'Tab', 'Escape', 'ArrowLeft', 'Enter', 'Space']) assert.ok(keptKey(kept), kept);
  assert.equal(keptKey('0'), undefined);
  assert.deepEqual(assignKey(STANDARD_KEYS, 'game.back', 'ArrowLeft'), { ok: false, why: 'Left arrow can’t be used: The board uses it to place a stone by keyboard.' });
  assert.deepEqual(assignKey(STANDARD_KEYS, 'game.back', 'End'), { ok: false, why: 'End is already End of the line.' });
  const j = assignKey(STANDARD_KEYS, 'game.back', 'J');
  assert.equal(j.ok && j.map['game.back'], 'J');
  assert.equal(assignKey(STANDARD_KEYS, 'game.back', 'Shift+ArrowLeft').ok, true, 'its own key again');
  const none = assignKey(STANDARD_KEYS, 'game.end', null);
  assert.equal(none.ok && none.map['game.end'], null);
});

test('the keys saved and read back: only the changed ones are written; what can’t be used takes the standard key', () => {
  assert.equal(writeKeymap(STANDARD_KEYS), null);
  assert.deepEqual(parseKeymap(null), STANDARD_KEYS);
  // End moved to Back: End freed from its action first, then given.
  let map = assignKey(STANDARD_KEYS, 'game.end', null).map;
  map = assignKey(map, 'game.back', 'End').map;
  const text = writeKeymap(map);
  assert.deepEqual(JSON.parse(text), { 'game.back': 'End', 'game.end': null });
  assert.deepEqual(parseKeymap(text), map);
  assert.deepEqual(parseKeymap('nope'), STANDARD_KEYS);
  assert.deepEqual(parseKeymap('[1]'), STANDARD_KEYS);
  // Unknown actions, kept keys and keys given twice: the standard key stays.
  assert.deepEqual(parseKeymap(JSON.stringify({ 'game.fly': 'F', 'game.back': 'Tab', 'game.forward': 'Home', 'game.start': 7 })), STANDARD_KEYS);
});
