import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { build } from 'esbuild';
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
  'anivexa-ipc-cancellation',
);
const fixtureAppRoot = path.join(fixtureRoot, 'app');
const cancellationHelper = path.join(
  repositoryRoot,
  'src',
  'services',
  'anivexa-desktop-request.mts',
);
const preloadEntry = path.join(repositoryRoot, 'src', 'preload.ts');
const runtimeEntry = path.join(
  repositoryRoot,
  'src',
  'electron',
  'anivexa-runtime.ts',
);
const workerEntry = path.join(
  repositoryRoot,
  'src',
  'electron',
  'anivexa-utility.cjs',
);

test(
  'renderer abort crosses preload and IPC, returns HTTP 499, and leaves the UtilityProcess usable',
  { skip: process.platform !== 'win32', timeout: 30_000 },
  async () => {
    const temporaryRoot = mkdtempSync(
      path.join(tmpdir(), 'animonkey-anivexa-ipc-cancel-'),
    );
    const appRoot = path.join(temporaryRoot, 'app');
    const userDataPath = path.join(temporaryRoot, 'user-data');
    const runtimeRoot = path.join(appRoot, 'anivexa-runtime');

    try {
      cpSync(fixtureAppRoot, appRoot, { recursive: true });
      mkdirSync(userDataPath);
      copyFileSync(workerEntry, path.join(runtimeRoot, 'utility-worker.cjs'));

      await Promise.all([
        build({
          bundle: true,
          entryPoints: [runtimeEntry],
          external: ['electron'],
          format: 'cjs',
          outfile: path.join(appRoot, 'anivexa-runtime-main.cjs'),
          platform: 'node',
          target: 'node20',
        }),
        build({
          bundle: true,
          entryPoints: [preloadEntry],
          external: ['electron'],
          format: 'cjs',
          outfile: path.join(appRoot, 'preload.cjs'),
          platform: 'node',
          target: 'node20',
        }),
        build({
          bundle: true,
          entryPoints: [cancellationHelper],
          format: 'iife',
          globalName: 'AnivexaRequestHarness',
          outfile: path.join(appRoot, 'request-helper.js'),
          platform: 'browser',
          target: 'es2022',
        }),
      ]);

      const result = spawnSync(electronPath, [appRoot], {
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
        timeout: 20_000,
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
      assert.deepEqual(report, {
        type: 'result',
        ok: true,
        cancellationReasonPreserved: true,
        cancelledResponse: { status: 499, body: '' },
        abortObservedByApi: true,
        nextResponse: { status: 200, body: '{"ok":true}' },
      });
      assert.equal(
        existsSync(path.join(temporaryRoot, 'anivexa-abort-observed')),
        true,
      );
    } finally {
      rmSync(temporaryRoot, { force: true, recursive: true });
    }
  },
);
