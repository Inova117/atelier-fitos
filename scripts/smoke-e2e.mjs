import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 18900;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForReady(baseUrl, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/ready`);
      if (res.ok) return;
    } catch {
      // retry until listening
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Server at ${baseUrl} did not become ready within ${timeoutMs}ms`);
}

async function main() {
  const port = await getFreePort();
  const dbPath = path.join(os.tmpdir(), `atelier-smoke-${Date.now()}.db`);
  const baseUrl = `http://127.0.0.1:${port}`;

  const child = spawn(process.execPath, ['dist/server/server/src/index.js'], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ATELIER_DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrBuf = '';
  child.stderr.on('data', (chunk) => {
    stderrBuf += String(chunk);
  });

  try {
    await waitForReady(baseUrl);

    // 1. Health + Ready + Security Headers + Request-Id
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(healthRes.headers.get('referrer-policy')?.includes('strict-origin'));
    assert.ok(healthRes.headers.get('content-security-policy')?.includes("default-src 'self'"));
    assert.ok(healthRes.headers.get('x-request-id'));
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.sqlite, 'connected');

    const readyRes = await fetch(`${baseUrl}/api/ready`);
    assert.equal(readyRes.status, 200);
    const ready = await readyRes.json();
    assert.equal(ready.ready, true);

    const openApiRes = await fetch(`${baseUrl}/api/openapi.json`);
    assert.equal(openApiRes.status, 200);
    const openApi = await openApiRes.json();
    assert.equal(openApi.openapi, '3.1.0');
    assert.ok(openApi.paths['/api/fit/simulate']);

    // 2. Main Editorial Web App HTML
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('ATELIER // FITOS'));

    // 3. Standalone Storefront Demo + Compiled Shadow-DOM SDK
    const storeRes = await fetch(`${baseUrl}/storefront-demo?sku=ATL-001`);
    assert.equal(storeRes.status, 200);
    const storeHtml = await storeRes.text();
    assert.ok(storeHtml.includes('/sdk/atelier-fit-sdk.js'));
    assert.ok(storeHtml.includes('atelier-fit-button'));

    const sdkRes = await fetch(`${baseUrl}/sdk/atelier-fit-sdk.js`);
    assert.equal(sdkRes.status, 200);
    const sdkCode = await sdkRes.text();
    assert.ok(sdkCode.includes('attachShadow'));
    assert.ok(sdkCode.includes('atelier-fit-button'));

    // 4. Anisotropic Fit Physics (Standing vs Seated must differ cleanly)
    const standingRes = await fetch(`${baseUrl}/api/fit/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'ATL-001', profileId: 'prof-clara', postureMode: 'standing' }),
    });
    assert.equal(standingRes.status, 200);
    const standing = await standingRes.json();

    const seatedRes = await fetch(`${baseUrl}/api/fit/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'ATL-001', profileId: 'prof-clara', postureMode: 'seated' }),
    });
    assert.equal(seatedRes.status, 200);
    const seated = await seatedRes.json();
    assert.notEqual(standing.simulation.summary, seated.simulation.summary);
    assert.ok(seated.simulation.summary.toLowerCase().includes('seated'));

    // 5. Try-On Consent Enforcement & Audit
    const deniedRes = await fetch(`${baseUrl}/api/tryon/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        photoSource: 'https://example.com/shopper.jpg',
        consent: false,
      }),
    });
    assert.equal(deniedRes.status, 400);

    // 6. Clean Graceful Shutdown on SIGTERM
    const exitPromise = new Promise((resolve) => {
      child.once('exit', (code, signal) => resolve({ code, signal }));
    });
    child.kill('SIGTERM');
    const exitResult = await exitPromise;
    assert.equal(exitResult.code, 0, `Expected graceful exit 0, got ${JSON.stringify(exitResult)} stderr=${stderrBuf}`);

    process.stdout.write(
      `${JSON.stringify({ smoke: 'passed', port, checks: 7, gracefulShutdown: 'ok' })}\n`,
    );
  } finally {
    if (!child.killed) child.kill('SIGKILL');
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.rmSync(`${dbPath}${suffix}`, { force: true });
      } catch {
        // ignore cleanup errors
      }
    }
  }
}

main().catch((err) => {
  process.stderr.write(`SMOKE E2E FAILED: ${err instanceof Error ? err.stack || err.message : String(err)}\n`);
  process.exit(1);
});
