// Electron loads this isolated test harness through its CommonJS application entry.
/* global process, require, setTimeout, clearTimeout */
/* eslint-disable @typescript-eslint/no-require-imports */

const path = require('node:path');
const { app, utilityProcess } = require('electron');

const CANCELLED_REQUEST_ID = '11111111-1111-4111-8111-111111111111';
const NORMAL_REQUEST_ID = '22222222-2222-4222-8222-222222222222';

let worker;
let phase = 'starting';
let finished = false;
let abortObserved = false;
let cancelledResponseSuppressed = false;
let cancelledResponseSeen = false;

const timeout = setTimeout(
  () => finish(false, `harness-timeout-${phase}`),
  12_000,
);

function finish(ok, code) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  worker?.kill();

  const report = {
    type: 'result',
    ok,
    abortObserved,
    cancelledResponseSuppressed,
    normalResponseStatus: ok ? 200 : null,
  };
  if (!ok) report.code = code;
  process.stdout.write(JSON.stringify(report) + '\n', () => {
    app.exit(ok ? 0 : 1);
  });
}

try {
  app.setPath('userData', process.env.ANIMONKEY_TEST_USER_DATA);
} catch {
  finish(false, 'user-data-path-failed');
}

app
  .whenReady()
  .then(() => {
    if (finished) return;
    worker = utilityProcess.fork(process.env.ANIMONKEY_TEST_WORKER_PATH, [], {
      env: {
        ANIVEXA_API_ROOT: path.resolve(process.env.ANIMONKEY_TEST_API_ROOT),
        CACHE_ENABLED: 'false',
        NODE_ENV: 'test',
        PATH: process.env.PATH ?? '',
        SystemRoot: process.env.SystemRoot ?? '',
        TEMP: process.env.TEMP ?? '',
        TMP: process.env.TMP ?? '',
      },
      serviceName: 'Anivexa cancellation test',
      stdio: 'ignore',
    });

    worker.on('message', (message) => {
      if (!message || typeof message !== 'object') return;

      if (message.type === 'startup-error') {
        finish(false, 'utility-process-startup-failed');
        return;
      }

      if (message.type === 'ready' && phase === 'starting') {
        phase = 'waiting-for-fetch';
        worker.postMessage({
          type: 'request',
          requestId: CANCELLED_REQUEST_ID,
          route: '/episodes/123',
        });
        return;
      }

      if (
        message.type === 'test-fetch-started' &&
        phase === 'waiting-for-fetch'
      ) {
        phase = 'waiting-for-abort';
        worker.postMessage({
          type: 'cancel',
          requestId: CANCELLED_REQUEST_ID,
        });
        return;
      }

      if (
        message.type === 'test-abort-observed' &&
        phase === 'waiting-for-abort'
      ) {
        abortObserved = true;
        phase = 'checking-cancelled-response';
        setTimeout(() => {
          if (finished) return;
          if (cancelledResponseSeen) {
            finish(false, 'cancelled-request-produced-a-response');
            return;
          }
          cancelledResponseSuppressed = true;
          phase = 'waiting-for-normal-response';
          worker.postMessage({
            type: 'request',
            requestId: NORMAL_REQUEST_ID,
            route: '/episodes/456',
          });
        }, 30);
        return;
      }

      if (message.type === 'test-signal-state') {
        if (message.aborted !== true) {
          finish(false, 'cancel-message-did-not-abort-request');
        } else if (!abortObserved) {
          finish(false, 'abort-event-was-not-observed');
        }
        return;
      }

      if (
        message.type === 'response' &&
        message.requestId === CANCELLED_REQUEST_ID
      ) {
        cancelledResponseSeen = true;
        if (phase !== 'checking-cancelled-response') {
          finish(false, 'cancelled-request-produced-a-response');
        }
        return;
      }

      if (
        message.type === 'response' &&
        message.requestId === NORMAL_REQUEST_ID &&
        phase === 'waiting-for-normal-response'
      ) {
        if (message.status !== 200 || message.body !== '{"ok":true}') {
          finish(false, 'normal-request-changed');
          return;
        }
        finish(true, 'passed');
      }
    });

    worker.on('exit', (code) => {
      if (!finished) finish(false, `utility-process-exited-${code}`);
    });
  })
  .catch(() => finish(false, 'electron-app-not-ready'));
