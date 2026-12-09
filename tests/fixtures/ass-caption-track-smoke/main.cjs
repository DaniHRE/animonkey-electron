/* global __dirname, process, require, Response, setTimeout, clearTimeout */
/* eslint-disable @typescript-eslint/no-require-imports */

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, protocol } = require('electron');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'animonkey-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow;
let finished = false;

function finish(report) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  mainWindow?.destroy();
  process.stdout.write(
    JSON.stringify({ type: 'result', ...report }) + '\n',
    () => app.exit(report.ok ? 0 : 1),
  );
}

const timeout = setTimeout(
  () => finish({ ok: false, failure: 'harness-timeout' }),
  30_000,
);

app.setPath('userData', process.env.ANIMONKEY_TEST_USER_DATA);

app
  .whenReady()
  .then(async () => {
    protocol.handle(
      'animonkey-media',
      () =>
        new Response(fs.readFileSync(path.join(__dirname, 'caption.ass')), {
          headers: { 'content-type': 'text/x-ssa; charset=utf-8' },
        }),
    );
    mainWindow = new BrowserWindow({
      show: false,
      offscreen: true,
      width: 640,
      height: 360,
      backgroundColor: '#000000',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    mainWindow.webContents.on('console-message', (_event, level, message) => {
      if (level >= 2) process.stderr.write(`renderer: ${message}\n`);
    });
    mainWindow.webContents.on('did-fail-load', (_event, code, description) =>
      process.stderr.write(`load failed: ${code} ${description}\n`),
    );
    mainWindow.webContents.on('render-process-gone', (_event, details) =>
      process.stderr.write(`renderer exited: ${details.reason}\n`),
    );
    mainWindow.webContents.setFrameRate(30);

    await mainWindow.loadFile(path.join(process.argv[2], 'index.html'));
    const renderer = await mainWindow.webContents.executeJavaScript(
      '(async () => { while (!window.__assCaptionTrackResult?.done) await new Promise((resolve) => setTimeout(resolve, 50)); return window.__assCaptionTrackResult; })()',
    );
    const ok =
      renderer.selectedLabel === 'PT-BR · ASS' &&
      renderer.selectedMode === 'showing' &&
      renderer.trackType === 'ass' &&
      renderer.videoWidth === 640 &&
      renderer.videoHeight === 360 &&
      renderer.canvasExists &&
      renderer.canvasWidth >= 640 &&
      renderer.canvasHeight >= 360 &&
      renderer.whitePixels > 50 &&
      renderer.redPixels > 50;
    finish({ ok, renderer });
  })
  .catch((error) => {
    process.stderr.write(
      `harness error: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    finish({ ok: false, failure: 'harness-startup-failed' });
  });
