import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createPlayerShortcutBinding,
  DEFAULT_PLAYER_SHORTCUT_PREFERENCES,
  findPlayerShortcutCollision,
  normalizePlayerShortcutPreferences,
  toVidstackPlayerKeyShortcuts,
} from '../src/lib/player-keyboard-shortcuts.ts';

test('normalizes player shortcut defaults and rejects duplicate bindings', () => {
  assert.deepEqual(
    normalizePlayerShortcutPreferences({
      seekBackward: { key: 'x' },
      seekForward: { key: 'x' },
      volumeUp: { key: 'ArrowUp' },
      volumeDown: null,
    }),
    {
      seekBackward: { key: 'x' },
      seekForward: DEFAULT_PLAYER_SHORTCUT_PREFERENCES.seekForward,
      volumeUp: DEFAULT_PLAYER_SHORTCUT_PREFERENCES.volumeUp,
      volumeDown: null,
    },
  );
});

test('captures supported keys without modifiers and rejects application modifiers', () => {
  const event = (key, modifiers = {}) => ({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    getModifierState: () => false,
    ...modifiers,
  });

  assert.deepEqual(createPlayerShortcutBinding(event('a')), { key: 'a' });
  assert.deepEqual(createPlayerShortcutBinding(event('ArrowLeft')), {
    key: 'ArrowLeft',
  });
  assert.equal(createPlayerShortcutBinding(event('k')), null);
  assert.equal(
    createPlayerShortcutBinding(event('a', { ctrlKey: true })),
    null,
  );
  assert.equal(
    createPlayerShortcutBinding(event('a', { shiftKey: true })),
    null,
  );
  assert.equal(createPlayerShortcutBinding(event('Escape')), null);
});

test('checks player shortcut collisions and maps preferences to Vidstack keys', () => {
  const preferences = normalizePlayerShortcutPreferences({
    seekBackward: { key: 'a' },
    seekForward: { key: 'd' },
    volumeUp: { key: 'w' },
    volumeDown: { key: 's' },
  });

  assert.equal(
    findPlayerShortcutCollision({ key: 'd' }, preferences, 'seekBackward'),
    'seekForward',
  );
  assert.deepEqual(toVidstackPlayerKeyShortcuts(preferences), {
    togglePaused: 'k Space',
    toggleMuted: 'm',
    toggleFullscreen: 'f',
    togglePictureInPicture: 'i',
    toggleCaptions: 'c',
    seekBackward: ['a', 'j', 'J'],
    seekForward: ['d', 'l', 'L'],
    volumeUp: 'w',
    volumeDown: 's',
    speedUp: '>',
    slowDown: '<',
  });

  assert.equal(
    toVidstackPlayerKeyShortcuts({ ...preferences, volumeUp: null }).volumeUp,
    '',
  );
});
