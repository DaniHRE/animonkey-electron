// Electron loads this isolated harness without showing a window.
/* global __dirname, process, require, setTimeout, clearTimeout */
/* eslint-disable @typescript-eslint/no-require-imports */

const path = require('node:path');
const { existsSync } = require('node:fs');
const { app, BrowserWindow } = require('electron');
const {
  anivexaRuntime,
  registerAnivexaIpc,
} = require('./anivexa-runtime-main.cjs');

const ABORT_MARKER = 'anivexa-abort-observed';
let mainWindow;
let finished = false;

function finish(report) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  anivexaRuntime.stop();
  mainWindow?.destroy();
  process.stdout.write(
    JSON.stringify({ type: 'result', ...report }) + '\n',
    () => app.exit(report.ok ? 0 : 1),
  );
}

function pollRendererResult() {
  if (finished || !mainWindow || mainWindow.isDestroyed()) return;

  void mainWindow.webContents
    .executeJavaScript('window.__anivexaCancellationResult ?? null')
    .then((rendererReport) => {
      if (!rendererReport) {
        setTimeout(pollRendererResult, 25);
        return;
      }

      const abortObservedByApi = existsSync(
        path.join(process.env.TEMP ?? '', ABORT_MARKER),
      );
      const ok = rendererReport.ok === true && abortObservedByApi;
      finish({ ...rendererReport, ok, abortObservedByApi });
    })
    .catch(() => finish({ ok: false, failure: 'renderer-result-unavailable' }));
}

try {
  app.setPath('userData', process.env.ANIMONKEY_TEST_USER_DATA);
} catch {
  process.stdout.write(
    JSON.stringify({
      type: 'result',
      ok: false,
      failure: 'user-data-path-failed',
    }) + '\n',
  );
  app.exit(1);
}

const timeout = setTimeout(
  () => finish({ ok: false, failure: 'harness-timeout' }),
  16_000,
);

registerAnivexaIpc((event) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) {
    throw new Error('Untrusted Anivexa IPC sender.');
  }
});

app
  .whenReady()
  .then(async () => {
    await anivexaRuntime.start();
    mainWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    await mainWindow.loadFile(path.join(__dirname, 'index.html'));
    pollRendererResult();
  })
  .catch(() => finish({ ok: false, failure: 'harness-startup-failed' }));
