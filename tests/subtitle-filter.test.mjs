import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterSubtitles } from '../src/lib/subtitle.ts';

test('keeps the ASS subtitle when a provider has duplicate tracks for one language', () => {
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
    { kind: 'captions', lang: 'en', url: 'https://example.test/captions.vtt' },
  ];

  assert.deepEqual(filterSubtitles(subtitles), [subtitles[1], subtitles[2]]);
});

test('uses explicit ASS format metadata when the URL has no extension', () => {
  const assSubtitle = {
    kind: 'captions',
    lang: 'pt-BR',
    url: 'https://example.test/captions?id=42',
    format: 'ass',
  };

  assert.deepEqual(
    filterSubtitles([
      {
        kind: 'captions',
        lang: 'pt-BR',
        url: 'https://example.test/captions.vtt',
      },
      assSubtitle,
    ]),
    [assSubtitle],
  );
});
