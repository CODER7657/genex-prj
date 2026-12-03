/**
 * Starts the real server in a child process and talks to it over HTTP.
 *
 * server.js starts listening as soon as it is loaded, so it cannot be required
 * inside jest. This is the only test that proves the file still loads: every
 * require resolves, the models sync, and the routes are mounted where the
 * frontend expects them.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

jest.setTimeout(60000);

let child;
let dir;
let base;
let output = '';

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const waitUntilUp = async (url, deadline) => {
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`server exited with code ${child.exitCode}:\n${output.slice(-2000)}`);
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.status < 500) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`server did not answer in time:\n${output.slice(-2000)}`);
};

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'genex-server-'));
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      SQLITE_STORAGE: path.join(dir, 'smoke.sqlite'),
      JWT_SECRET: 'smoke-test-jwt-secret-not-used-anywhere-else',
      SESSION_SECRET: 'smoke-test-session-secret-not-used-anywhere-else',
      FORCE_REDIS: 'false',
      LOG_LEVEL: 'error'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  await waitUntilUp(`${base}/health`, Date.now() + 45000);
});

afterAll(async () => {
  if (child && child.exitCode === null) {
    const gone = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await gone;
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

const get = (route, headers) => fetch(base + route, { headers, signal: AbortSignal.timeout(10000) });

test('the server starts and reports its health', async () => {
  const res = await get('/health');
  expect(res.status).toBeLessThan(500);
  expect(output).not.toMatch(/Cannot find module/);
});

test('chat routes are mounted and refuse a request without a token', async () => {
  for (const route of ['/api/chat/sessions', '/api/chat/stats', '/api/chat/export']) {
    const res = await get(route);
    expect([401, 403]).toContain(res.status);
  }
});

test('a made-up token is refused, not accepted', async () => {
  const res = await get('/api/chat/sessions', { Authorization: 'Bearer not-a-real-token' });
  expect([401, 403]).toContain(res.status);
});

test('the removed MongoDB routes are gone, with or without a token', async () => {
  for (const route of ['/api/users/profile', '/api/assessments/history', '/api/assessments/forms']) {
    expect((await get(route)).status).toBe(404);
    expect((await get(route, { Authorization: 'Bearer not-a-real-token' })).status).toBe(404);
  }
});

test('registration validates its input over real HTTP', async () => {
  const res = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ age: 'not-a-number' }),
    signal: AbortSignal.timeout(10000)
  });
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.status).toBeLessThan(500);
});

// socket.io carries the live chat. The Engine.IO handshake runs before the JWT
// check in io.use, so it proves the transport (engine.io, ws) loads and answers
// after a dependency bump without needing a real token.
test('the socket transport completes its handshake', async () => {
  const res = await get('/socket.io/?EIO=4&transport=polling');
  expect(res.status).toBe(200);
  const body = await res.text();
  expect(body.startsWith('0')).toBe(true);
  expect(JSON.parse(body.slice(1))).toEqual(expect.objectContaining({ sid: expect.any(String) }));
});

test('the socket transport refuses a handshake it cannot speak', async () => {
  const res = await get('/socket.io/?EIO=1&transport=polling');
  expect(res.status).toBe(400);
});

const post = (route, body) =>
  fetch(base + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });

// Every token the auth routes hand out must open the protected routes. Login and
// refresh used to sign without the audience that authMiddleware requires, so their
// tokens were refused everywhere and only the register token worked. Runs before
// the empty-POST test below, which spends the auth rate limit.
test('tokens from register, login and refresh all open a protected route', async () => {
  const email = `smoke-${Date.now()}@example.test`;
  const password = 'smoke-test-password-1';
  const opens = async (token) =>
    (await get('/api/chat/sessions', { Authorization: `Bearer ${token}` })).status;

  const reg = await post('/api/auth/register', { age: 30, email, password, anonymous: false, termsAccepted: true });
  const regBody = await reg.json();
  expect({ status: reg.status, body: regBody }).toEqual({ status: 201, body: expect.anything() });
  expect(await opens(regBody.tokens.accessToken)).toBe(200);

  const login = await post('/api/auth/login', { email, password });
  const loginBody = await login.json();
  expect({ status: login.status, body: loginBody }).toEqual({ status: 200, body: expect.anything() });
  expect(await opens(loginBody.tokens.accessToken)).toBe(200);

  const refresh = await post('/api/auth/refresh', { refreshToken: loginBody.tokens.refreshToken });
  const refreshBody = await refresh.json();
  expect({ status: refresh.status, body: refreshBody }).toEqual({ status: 200, body: expect.anything() });
  expect(await opens(refreshBody.tokens.accessToken)).toBe(200);
});

// Express 5's body parser leaves req.body undefined when there is no body, and the
// handlers destructure it. An empty POST must be refused, not crash into a 500.
test('POSTs without a body are refused with a 4xx, not a crash', async () => {
  for (const route of ['/api/auth/login', '/api/auth/register', '/api/auth/refresh']) {
    for (const headers of [{ 'Content-Type': 'application/json' }, {}]) {
      const res = await fetch(base + route, { method: 'POST', headers, signal: AbortSignal.timeout(10000) });
      expect({ route, headers, status: res.status }).toEqual({ route, headers, status: expect.any(Number) });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    }
  }
});
