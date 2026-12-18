import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REQUEST_CANCELLED_MESSAGE,
  REQUEST_TIMEOUT_MESSAGE,
  settleAnivexaDesktopRequest,
} from '../src/electron/anivexa-request-cancellation.mts';

test('turns an expected renderer cancellation into the internal 499 response', async () => {
  const response = await settleAnivexaDesktopRequest(
    Promise.reject(new Error(REQUEST_CANCELLED_MESSAGE)),
  );

  assert.deepEqual(response, { status: 499, body: '' });
});

test('preserves successful Anivexa responses', async () => {
  const response = { status: 200, body: '{"episodes":[]}' };

  assert.equal(
    await settleAnivexaDesktopRequest(Promise.resolve(response)),
    response,
  );
});

test('turns an expected runtime timeout into an internal 504 response', async () => {
  const response = await settleAnivexaDesktopRequest(
    Promise.reject(new Error(REQUEST_TIMEOUT_MESSAGE)),
  );

  assert.deepEqual(response, { status: 504, body: '' });
});

test('still rejects unexpected Anivexa errors', async () => {
  const error = new Error('Unexpected runtime failure.');

  await assert.rejects(
    settleAnivexaDesktopRequest(Promise.reject(error)),
    (cause) => cause === error,
  );
});
