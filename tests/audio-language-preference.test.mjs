import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_AUDIO_LANGUAGE,
  findPreferredAudioTrackIndex,
  isAudioLanguagePreference,
  normalizeAudioLanguagePreference,
} from '../src/lib/audio-language-preference.ts';

test('defaults missing or invalid audio preferences to provider selection', () => {
  assert.equal(DEFAULT_AUDIO_LANGUAGE, 'auto');
  assert.equal(normalizeAudioLanguagePreference(null), 'auto');
  assert.equal(normalizeAudioLanguagePreference('invalid'), 'auto');
  assert.equal(isAudioLanguagePreference('pt-BR'), true);
  assert.equal(isAudioLanguagePreference('pt'), false);
});

test('prefers an exact audio language match before a base-language fallback', () => {
  const tracks = [
    { language: 'pt' },
    { language: 'ja-JP' },
    { language: 'pt-BR' },
  ];

  assert.equal(findPreferredAudioTrackIndex(tracks, 'pt-BR'), 2);
  assert.equal(findPreferredAudioTrackIndex(tracks, 'ja'), 1);
});

test('keeps provider selection when no matching track is available', () => {
  assert.equal(
    findPreferredAudioTrackIndex([{ language: '' }, { language: 'ja' }], 'en'),
    -1,
  );
  assert.equal(findPreferredAudioTrackIndex([{ language: 'ja' }], 'auto'), -1);
});

test('automatic audio preference selects Brazilian Portuguese when available', () => {
  const tracks = [
    { language: 'ja-JP' },
    { language: 'pt_BR' },
    { language: 'en' },
  ];

  assert.equal(findPreferredAudioTrackIndex(tracks, 'auto'), 1);
  assert.equal(findPreferredAudioTrackIndex([{ language: 'pt' }], 'auto'), -1);
});
