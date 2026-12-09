import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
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
  'ass-caption-track-smoke',
);

test(
  'Vidstack selects and displays the default ASS track in Electron',
  { skip: process.platform !== 'win32', timeout: 60_000 },
  async () => {
    const temporaryRoot = mkdtempSync(
      path.join(tmpdir(), 'animonkey-ass-track-smoke-'),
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
      const captionPath = path.join(
        repositoryRoot,
        'tests',
        'fixtures',
        'ass-caption-smoke',
        'caption.ass',
      );
      writeFileSync(
        path.join(appRoot, 'caption.ass'),
        readFileSync(captionPath, 'utf8').replaceAll(
          '0:00:05.00',
          '0:10:00.00',
        ),
      );
      writeFileSync(
        path.join(appRoot, 'package.json'),
        JSON.stringify({ name: 'animonkey-ass-track-smoke', main: 'main.cjs' }),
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
        timeout: 45_000,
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
      assert.equal(
        report.ok,
        true,
        JSON.stringify({ report, stderr: result.stderr }),
      );
      assert.equal(result.signal, null, result.stderr.slice(-1_000));
      assert.equal(result.status, 0, JSON.stringify(report));
      assert.ok(report.renderer.whitePixels > 50, JSON.stringify(report));
      assert.ok(report.renderer.redPixels > 50, JSON.stringify(report));
      assert.equal(report.renderer.canvasAligned, true, JSON.stringify(report));
    } finally {
      rmSync(temporaryRoot, { force: true, recursive: true });
    }
  },
);
