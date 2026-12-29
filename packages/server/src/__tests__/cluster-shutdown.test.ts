// @ts-nocheck
/** Stopping the cluster has to stop it: no new workers, and no waiting for nothing. */
import { afterEach, expect, it } from 'vitest';
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SERVER_DIR = path.resolve(__dirname, '../..');
let home;
let primary;

afterEach(() => {
  try { process.kill(-primary.pid, 'SIGKILL'); } catch { /* already gone */ }
  fs.rmSync(home, { recursive: true, force: true });
});

it('exits once the workers are gone, without starting new ones', async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-cluster-'));
  primary = spawn(process.execPath, ['--import', 'tsx', 'src/cluster.ts'], {
    cwd: SERVER_DIR,
    detached: true, // own process group, so that no worker outlives the test
    // PORT 0: any free port
    env: { ...process.env, NODE_ENV: 'development', HOME: home, USERPROFILE: home, PORT: '0', CLUSTER_WORKERS: '2', JWT_SECRET: 'test-secret'.repeat(6) },
  });
  let output = '';
  const count = (text) => output.split(text).length - 1;
  const exited = new Promise((resolve) => primary.once('exit', (code) => resolve(code)));
  await new Promise((resolve) => {
    const read = (chunk) => { output += chunk; if (count('listening on port') >= 2) resolve(); };
    primary.stdout.on('data', read);
    primary.stderr.on('data', read);
  });

  const stopped = Date.now();
  primary.kill('SIGTERM');
  expect(await exited).toBe(0);
  expect(count('[Cluster] Worker ') - count(' died ')).toBe(2);
  expect(Date.now() - stopped).toBeLessThan(12_000);
}, 90_000);
