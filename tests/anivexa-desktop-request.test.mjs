import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REQUEST_CANCELLED_MESSAGE,
  settleAnivexaDesktopRequest,
} from '../src/electron/anivexa-request-cancellation.mts';
import { requestAnivexaDesktop } from '../src/services/anivexa-desktop-request.mts';

test('renderer abort cancels the IPC request and preserves its abort reason', async () => {
  const controller = new AbortController();
  const reason = new DOMException('The route changed.', 'AbortError');
  const requestId = '123e4567-e89b-42d3-a456-426614174000';
  const canceledIds = [];
  let resolveBridgeResponse;
  const bridgeResponse = new Promise((resolve) => {
    resolveBridgeResponse = resolve;
  });
  const bridge = {
    request: async (request, receivedRequestId) => {
      assert.deepEqual(request, { kind: 'episodes', animeId: '200294' });
      assert.equal(receivedRequestId, requestId);
      return bridgeResponse;
    },
    cancel: (receivedRequestId) => {
      canceledIds.push(receivedRequestId);
      void settleAnivexaDesktopRequest(
        Promise.reject(new Error(REQUEST_CANCELLED_MESSAGE)),
      ).then(resolveBridgeResponse);
    },
  };

  const request = requestAnivexaDesktop(
    bridge,
    '/episodes/200294',
    controller.signal,
    () => requestId,
  );
  controller.abort(reason);

  await assert.rejects(request, (error) => error === reason);
  assert.deepEqual(canceledIds, [requestId]);
  assert.deepEqual(await bridgeResponse, { status: 499, body: '' });
});

test('an already aborted renderer request never invokes the IPC bridge', async () => {
  const controller = new AbortController();
  const reason = new DOMException('The route changed.', 'AbortError');
  controller.abort(reason);
  let requestCalls = 0;
  let cancelCalls = 0;

  await assert.rejects(
    requestAnivexaDesktop(
      {
        request: async () => {
          requestCalls += 1;
          return { status: 200, body: '{}' };
        },
        cancel: () => {
          cancelCalls += 1;
        },
      },
      '/episodes/200294',
      controller.signal,
      () => '123e4567-e89b-42d3-a456-426614174000',
    ),
    (error) => error === reason,
  );

  assert.equal(requestCalls, 0);
  assert.equal(cancelCalls, 0);
});
