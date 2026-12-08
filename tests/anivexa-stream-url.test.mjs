import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAnivexaInternalStreamUrl } from '../src/lib/anivexa-stream-url.mjs';

test('identifies streams that point back to the embedded Anivexa API', () => {
  assert.equal(
    isAnivexaInternalStreamUrl(
      'http://anivexa.internal/stream/animesalt/example/sub',
    ),
    true,
  );
  assert.equal(
    isAnivexaInternalStreamUrl('https://anivexa.internal/stream/example'),
    true,
  );
});

test('keeps public provider URLs and lookalike domains available', () => {
  assert.equal(
    isAnivexaInternalStreamUrl('https://player.example/episode/123'),
    false,
  );
  assert.equal(
    isAnivexaInternalStreamUrl('https://anivexa.internal.example/stream'),
    false,
  );
});

test('does not classify malformed values as internal API URLs', () => {
  assert.equal(isAnivexaInternalStreamUrl('not a URL'), false);
});
