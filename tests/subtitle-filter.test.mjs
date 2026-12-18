import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterSubtitles, getPreferredSubtitle } from '../src/lib/subtitle.ts';

test('keeps every supported language variant and format', () => {
  const subtitles = [
    {
      kind: 'captions',
      lang: 'pt-BR',
      url: 'https://example.test/captions.vtt',
    },
    {
      kind: 'captions',
      lang: 'pt-BR',
      url: 'https://example.test/captions.ass',
    },
    {
      kind: 'captions',
      lang: 'en',
      url: 'https://example.test/captions-en.vtt',
    },
  ];

  assert.deepEqual(filterSubtitles(subtitles), subtitles);
});

test('keeps every variant when the format is provided as metadata', () => {
  const assSubtitle = {
    kind: 'captions',
    lang: 'pt-BR',
    url: 'https://example.test/captions?id=42',
    format: 'ass',
  };

  const vttSubtitle = {
    kind: 'captions',
    lang: 'pt-BR',
    url: 'https://example.test/captions.vtt',
  };

  assert.deepEqual(filterSubtitles([vttSubtitle, assSubtitle]), [
    vttSubtitle,
    assSubtitle,
  ]);
});

test('removes duplicate URLs without collapsing distinct tracks by language', () => {
  const first = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese (Forced)',
    url: 'https://example.test/forced.ass',
  };
  const duplicate = { ...first };
  const full = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese',
    url: 'https://example.test/full.ass',
  };

  assert.deepEqual(filterSubtitles([first, duplicate, full]), [first, full]);
});

test('defaults to a full preferred-language track over a forced or SDH track', () => {
  const forced = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese - Brazilian (Forced)',
    url: 'https://example.test/forced.ass',
  };
  const full = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese - Brazilian',
    url: 'https://example.test/full.ass',
  };
  const sdh = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese - Brazilian (SDH)',
    default: true,
    url: 'https://example.test/sdh.srt',
  };

  assert.equal(getPreferredSubtitle([forced, sdh, full]), full);
});

test('uses provider default metadata among full tracks in the preferred language', () => {
  const first = {
    kind: 'captions',
    lang: 'en',
    label: 'English',
    url: 'https://example.test/english.vtt',
  };
  const preferred = {
    kind: 'captions',
    lang: 'pt-BR',
    label: 'Portuguese - Brazilian',
    default: true,
    url: 'https://example.test/pt-br.ass',
  };

  assert.equal(getPreferredSubtitle([first, preferred]), preferred);
});
