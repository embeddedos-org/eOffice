// @ts-nocheck
import { spawn, ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import net from 'net';
import os from 'os';
import path from 'path';

const SERVER_DIR = path.resolve(__dirname, '../../..');
const SECRET = 'test-secret'.repeat(6);

export interface ServerProcess {
  child: ChildProcess;
  /** http://127.0.0.1:<port> */
  url: string;
  port: number;
  home: string;
  output: () => string;
  /** SIGTERM (or another signal), then resolve with the exit code. */
  stop: (signal?: NodeJS.Signals) => Promise<number | null>;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

export interface HttpResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  text: string;
}

/** Plain HTTP request. The test setup replaces the global fetch with a mock. */
export function request(
  url: string,
  options: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: options.method ?? 'GET', headers: options.headers, agent: false }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

/** A signed access token the spawned server accepts. */
export function tokenFor(username = 'alice', role = 'user'): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Date.now();
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    id: `id-${username}`, username, email: `${username}@example.com`, role, iat: now, exp: now + 3600_000,
  })}`;
  const signature = crypto.createHmac('sha256', SECRET).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}

/**
 * Run the real server (src/index.ts starts listening on import) on a free port
 * with its own home directory, so a test never reads or writes ~/.eoffice.
 */
export async function startServer(env: Record<string, string> = {}): Promise<ServerProcess> {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eoffice-server-'));
  const port = await freePort();
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: SERVER_DIR,
    env: { ...process.env, NODE_ENV: 'development', HOME: home, USERPROFILE: home, PORT: String(port), JWT_SECRET: SECRET, ...env },
  });
  // Do not leave the server behind when the test run is cut short
  const killChild = () => { child.kill('SIGKILL'); };
  process.once('exit', killChild);
  child.once('exit', () => process.removeListener('exit', killChild));

  let output = '';
  child.stdout?.on('data', (chunk) => { output += chunk; });
  child.stderr?.on('data', (chunk) => { output += chunk; });
  const exited = new Promise<number | null>((resolve) => child.once('exit', (code) => resolve(code)));

  const url = `http://127.0.0.1:${port}`;
  // Starts in about two seconds; the margin is for a busy CI machine.
  const deadline = Date.now() + 50_000;
  for (;;) {
    if (child.exitCode !== null || Date.now() > deadline) {
      const reason = child.exitCode !== null ? `exited with code ${child.exitCode}` : 'did not answer in time';
      child.kill('SIGKILL');
      fs.rmSync(home, { recursive: true, force: true });
      throw new Error(`server ${reason}:\n${output}`);
    }
    const ready = await request(`${url}/api/health`).then((res) => res.status === 200, () => false);
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return {
    child, url, port, home,
    output: () => output,
    stop: async (signal = 'SIGTERM') => {
      if (child.exitCode === null) child.kill(signal);
      const code = await exited;
      fs.rmSync(home, { recursive: true, force: true });
      return code;
    },
  };
}
