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
  25_000,
);

app.setPath('userData', process.env.ANIMONKEY_TEST_USER_DATA);

app
  .whenReady()
  .then(async () => {
    protocol.handle(
      'animonkey-media',
      () =>
        new Response(fs.readFileSync(path.join(__dirname, 'caption.ass')), {
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        }),
    );
    mainWindow = new BrowserWindow({
      show: false,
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

    await mainWindow.loadFile(path.join(process.argv[2], 'index.html'));
    const renderer = await mainWindow.webContents.executeJavaScript(
      '(async () => { while (!window.__assCaptionResult?.canvasReady) await new Promise((resolve) => setTimeout(resolve, 50)); return window.__assCaptionResult; })()',
    );
    const ok =
      renderer.canvasReady &&
      renderer.videoWidth === 640 &&
      renderer.videoHeight === 360 &&
      !renderer.trackFailed &&
      renderer.canRenderAss &&
      renderer.canRenderSsa &&
      renderer.rejectsVtt &&
      renderer.whitePixels > 50 &&
      renderer.redPixels > 500;
    finish({
      ok,
      renderer,
      whitePixels: renderer.whitePixels,
      redPixels: renderer.redPixels,
    });
  })
  .catch(() => finish({ ok: false, failure: 'harness-startup-failed' }));
