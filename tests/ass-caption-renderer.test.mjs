import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const fixtureRoot = path.join(
  repositoryRoot,
  'tests',
  'fixtures',
  'ass-caption-smoke',
);

test(
  'JASSUB renders ASS vectors and dialogue under the packaged renderer CSP',
  { skip: process.platform !== 'win32', timeout: 45_000 },
  async () => {
    const temporaryRoot = mkdtempSync(
      path.join(tmpdir(), 'animonkey-ass-caption-smoke-'),
    );
    const appRoot = path.join(temporaryRoot, 'app');
    const rendererRoot = path.join(temporaryRoot, 'renderer');
    const userDataPath = path.join(temporaryRoot, 'user-data');

    try {
      mkdirSync(appRoot);
      mkdirSync(userDataPath);
      await build({
        configFile: path.join(repositoryRoot, 'vite.renderer.config.mts'),
        root: fixtureRoot,
        build: { outDir: rendererRoot, emptyOutDir: true },
      });
      copyFileSync(
        path.join(fixtureRoot, 'main.cjs'),
        path.join(appRoot, 'main.cjs'),
      );
      copyFileSync(
        path.join(fixtureRoot, 'caption.ass'),
        path.join(appRoot, 'caption.ass'),
      );
      writeFileSync(
        path.join(appRoot, 'package.json'),
        JSON.stringify({
          name: 'animonkey-ass-caption-smoke',
          main: 'main.cjs',
        }),
      );

      const result = spawnSync(electronPath, [appRoot, rendererRoot], {
        cwd: repositoryRoot,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH ?? '',
          SystemRoot: process.env.SystemRoot ?? '',
          TEMP: temporaryRoot,
          TMP: temporaryRoot,
          ANIMONKEY_TEST_USER_DATA: userDataPath,
        },
        maxBuffer: 64 * 1024,
        timeout: 30_000,
        windowsHide: true,
      });

      assert.equal(result.error, undefined, result.error?.message);
      const reportLine = result.stdout
        .trim()
        .split(/\r?\n/)
        .find((line) => line.startsWith('{"type":"result"'));
      assert.ok(
        reportLine,
        JSON.stringify({
          status: result.status,
          stdout: result.stdout,
          stderr: result.stderr,
        }),
      );

      const report = JSON.parse(reportLine);
      assert.equal(report.ok, true, JSON.stringify(report));
      assert.equal(result.signal, null, result.stderr.slice(-1_000));
      assert.equal(result.status, 0, JSON.stringify(report));
      assert.ok(report.whitePixels > 50, JSON.stringify(report));
      assert.ok(report.redPixels > 500, JSON.stringify(report));
      assert.deepEqual(report.renderer, {
        canvasReady: true,
        videoWidth: 640,
        videoHeight: 360,
        trackFailed: false,
        canRenderAss: true,
        canRenderSsa: true,
        rejectsVtt: true,
        whitePixels: report.renderer.whitePixels,
        redPixels: report.renderer.redPixels,
      });
    } finally {
      rmSync(temporaryRoot, { force: true, recursive: true });
    }
  },
);
