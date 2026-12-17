import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isAccountIpcFailure,
  settleAccountIpcRequest,
  unwrapAccountIpcResult,
} from '../src/electron/account-ipc-result.mts';

test('returns expected account service failures through a resolved IPC result', async () => {
  const serviceError = new Error('The account service is unavailable.');
  serviceError.name = 'AccountServiceError';

  const result = await settleAccountIpcRequest(
    Promise.reject(serviceError),
    (error) => error instanceof Error && error.name === 'AccountServiceError',
  );

  assert.deepEqual(result, {
    __accountIpcFailure: true,
    message: 'The account service is unavailable.',
  });
  assert.equal(isAccountIpcFailure(result), true);
  assert.throws(() => unwrapAccountIpcResult(result), {
    message: 'The account service is unavailable.',
  });
});

test('preserves successful account IPC values', async () => {
  const snapshot = { key: '123:episode-1' };
  const result = await settleAccountIpcRequest(
    Promise.resolve(snapshot),
    (error) => error instanceof Error,
  );

  assert.equal(unwrapAccountIpcResult(result), snapshot);
});

test('does not serialize unexpected account IPC failures', async () => {
  const failure = new Error('Unexpected failure.');

  await assert.rejects(
    settleAccountIpcRequest(
      Promise.reject(failure),
      (error) => error instanceof Error && error.name === 'AccountServiceError',
    ),
    (error) => error === failure,
  );
});
