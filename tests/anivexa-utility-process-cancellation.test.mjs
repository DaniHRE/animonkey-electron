import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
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
  'anivexa-utility-process',
);
const workerPath = path.join(
  repositoryRoot,
  'src',
  'electron',
  'anivexa-utility.cjs',
);
const apiRoot = path.join(fixtureRoot, 'fake-api');

test(
  'an aborted request reaches the Electron UtilityProcess and suppresses its late response',
  { skip: process.platform !== 'win32', timeout: 20_000 },
  () => {
    const temporaryRoot = mkdtempSync(
      path.join(tmpdir(), 'animonkey-anivexa-cancel-'),
    );
    const userDataPath = path.join(temporaryRoot, 'user-data');
    mkdirSync(userDataPath);

    try {
      const result = spawnSync(electronPath, [fixtureRoot], {
        cwd: repositoryRoot,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH ?? '',
          SystemRoot: process.env.SystemRoot ?? '',
          TEMP: process.env.TEMP ?? '',
          TMP: process.env.TMP ?? '',
          ANIMONKEY_TEST_USER_DATA: userDataPath,
          ANIMONKEY_TEST_WORKER_PATH: workerPath,
          ANIMONKEY_TEST_API_ROOT: apiRoot,
        },
        maxBuffer: 64 * 1024,
        timeout: 15_000,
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
        abortObserved: true,
        cancelledResponseSuppressed: true,
        normalResponseStatus: 200,
      });
    } finally {
      rmSync(temporaryRoot, { force: true, recursive: true });
    }
  },
);
