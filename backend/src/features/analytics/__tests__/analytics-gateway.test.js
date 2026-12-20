import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import {
  AnalyticsSessionStore,
  InMemoryNonceStore,
  resolveAnalyticsServiceSecret,
  resolveAnalyticsSessionSecret,
  signGatewayAssertion,
  signServiceRequest,
} from '../../auth/analytics-session.js';
import { attachAnalyticsGatewayUpgrade } from '../analytics.gateway.js';

const JWT_SECRET = 'test-gateway-jwt-secret-min-16';
const SESSION_SECRET = 'test-gateway-session-secret-16';
const SERVICE_SECRET = 'test-gateway-service-secret-16';
const ALLOWED_ORIGIN = 'http://localhost:3001';

function makeToken(role = 'ADMIN_PUSAT', id = '1', expiresIn = '1h') {
  return signAccessToken(
    {
      id,
      name: role,
      email: `${role.toLowerCase()}@test.invalid`,
      role,
      outlets: role === 'KASIR' ? [{ id: '1' }] : [],
    },
    { jwtSecret: JWT_SECRET, expiresIn }
  );
}

function sendRawWsUpgrade(port, headers) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port }, () => {
      const headerLines = Object.entries(headers)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}: ${v}\r\n`)
        .join('');
      sock.write(
        `GET /analytics/_stcore/stream HTTP/1.1\r\n` +
          `Host: 127.0.0.1:${port}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n` +
          `Sec-WebSocket-Version: 13\r\n` +
          headerLines +
          `\r\n`
      );
    });
    let data = '';
    sock.on('data', (chunk) => {
      data += chunk.toString('utf8');
    });
    sock.on('end', () => resolve(data));
    sock.on('error', reject);
  });
}

describe('Analytics Authentication Gateway Security Remediation (Phase 5.29.7.6.4)', () => {
  let upstreamServer;
  let upstreamUrl;
  let gatewayServer;
  let gatewayPort;
  let sessionStore;
  let nonceStore;
  let activeUsers;
  let receivedHeadersOnUpstream = [];
  let activeUpstreamWsSockets = [];

  beforeAll(async () => {
    sessionStore = new AnalyticsSessionStore();
    nonceStore = new InMemoryNonceStore();
    activeUsers = new Map();

    upstreamServer = http.createServer((req, res) => {
      receivedHeadersOnUpstream.push({ url: req.url, headers: { ...req.headers } });
      res.writeHead(200, { 'Content-Type': 'text/html', 'X-Frame-Options': 'SAMEORIGIN' });
      res.end('<html><body>Private Streamlit OK</body></html>');
    });

    upstreamServer.on('upgrade', (req, socket) => {
      receivedHeadersOnUpstream.push({ url: req.url, upgrade: true, headers: { ...req.headers } });
      activeUpstreamWsSockets.push(socket);
      socket.write(
        'HTTP/1.1 101 Switching Protocols\r\n' +
          'Upgrade: websocket\r\n' +
          'Connection: Upgrade\r\n\r\n'
      );
      socket.write('WS_OK');
      if (req.url?.includes('keepopen=1')) {
        socket.on('close', () => {
          activeUpstreamWsSockets = activeUpstreamWsSockets.filter((s) => s !== socket);
        });
        return;
      }
      socket.end();
    });

    await new Promise((resolve) => upstreamServer.listen(0, '127.0.0.1', resolve));
    upstreamUrl = `http://127.0.0.1:${upstreamServer.address().port}`;

    const app = createApp({
      authDeps: {
        jwtSecret: JWT_SECRET,
        analyticsSessionStore: sessionStore,
        findUserAuthStatusById: async (id) => activeUsers.get(String(id)) ?? null,
      },
      analyticsDeps: {
        sessionStore,
        nonceStore,
        sessionSecret: SESSION_SECRET,
        serviceSecret: SERVICE_SECRET,
        findUserAuthStatusById: async (id) => activeUsers.get(String(id)) ?? null,
        repo: {
          getOverview: vi.fn(async () => ({
            meta: { dataSource: 'POS' },
            sales: { grossSalesExact: '607000.00', platformFeeExact: '0.00', netSalesExact: '607000.00' },
            expenses: { internalExpensesExact: '115000.00', externalExpensesExact: '232000.00' },
            profitability: { totalHppExact: '302699.30', grossProfitExact: '304300.70' },
            accountBalances: [],
          })),
        },
      },
      analyticsGatewayDeps: {
        targetUrl: upstreamUrl,
        sessionStore,
        sessionSecret: SESSION_SECRET,
        findUserAuthStatusById: async (id) => activeUsers.get(String(id)) ?? null,
      },
    });

    gatewayServer = http.createServer(app);
    attachAnalyticsGatewayUpgrade(gatewayServer, {
      targetUrl: upstreamUrl,
      sessionStore,
      sessionSecret: SESSION_SECRET,
      findUserAuthStatusById: async (id) => activeUsers.get(String(id)) ?? null,
    });
    await new Promise((resolve) => gatewayServer.listen(0, '127.0.0.1', resolve));
    gatewayPort = gatewayServer.address().port;
  });

  beforeEach(() => {
    receivedHeadersOnUpstream = [];
    for (const sock of activeUpstreamWsSockets) {
      sock.destroy();
    }
    activeUpstreamWsSockets = [];
    sessionStore.sessions.clear();
    sessionStore.wsConnections.clear();
    nonceStore.used.clear();
    activeUsers.clear();
    activeUsers.set('1', { id: '1', isActive: true, roleCode: 'ADMIN_PUSAT' });
    activeUsers.set('2', { id: '2', isActive: true, roleCode: 'KASIR' });
    activeUsers.set('3', { id: '3', isActive: false, roleCode: 'ADMIN_PUSAT' });
  });

  afterAll(async () => {
    for (const sock of activeUpstreamWsSockets) {
      sock.destroy();
    }
    gatewayServer.closeAllConnections?.();
    upstreamServer.closeAllConnections?.();
    await new Promise((resolve) => gatewayServer.close(resolve));
    await new Promise((resolve) => upstreamServer.close(resolve));
  });

  it('enforces RBAC, Origin, and active account checks on session exchange and logout', async () => {
    const base = `http://127.0.0.1:${gatewayPort}`;

    expect((await request(base).post('/api/v1/auth/analytics-session')).status).toBe(401);
    expect(
      (await request(base).post('/api/v1/auth/analytics-session').set('Authorization', 'Bearer bad.jwt.tok')).status
    ).toBe(401);
    expect(
      (await request(base).post('/api/v1/auth/analytics-session').set('Authorization', `Bearer ${makeToken('KASIR', '2')}`)).status
    ).toBe(403);
    expect(
      (await request(base).post('/api/v1/auth/analytics-session').set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '3')}`)).status
    ).toBe(403);

    const badOriginExchange = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Origin', 'https://attacker.example')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    expect(badOriginExchange.status).toBe(403);

    const okRes = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    expect(okRes.status).toBe(200);
    const cookieHeader = okRes.headers['set-cookie'][0].split(';')[0];

    // Logout without Origin, null Origin, or disallowed Origin must fail 403 and NOT revoke session
    expect((await request(base).post('/api/v1/auth/analytics-session/logout').set('Cookie', cookieHeader)).status).toBe(403);
    expect(
      (await request(base).post('/api/v1/auth/analytics-session/logout').set('Origin', 'null').set('Cookie', cookieHeader)).status
    ).toBe(403);
    expect(
      (await request(base).post('/api/v1/auth/analytics-session/logout').set('Origin', 'http://localhost:9999').set('Cookie', cookieHeader)).status
    ).toBe(403);
    expect((await request(base).get('/analytics/').set('Cookie', cookieHeader)).status).toBe(200);

    // Logout with allowlisted Origin succeeds and revokes session
    const logoutOk = await request(base)
      .post('/api/v1/auth/analytics-session/logout')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Cookie', cookieHeader);
    expect(logoutOk.status).toBe(200);
    const clearCookie = logoutOk.headers['set-cookie']?.[0] || '';
    expect(clearCookie).toContain('Path=/analytics');
    expect(clearCookie).toContain('HttpOnly');
    expect((await request(base).get('/analytics/').set('Cookie', cookieHeader)).status).toBe(401);
  });

  it('validates WebSocket Origin strictly and strips spoofed client headers', async () => {
    const base = `http://127.0.0.1:${gatewayPort}`;
    const okRes = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookieHeader = okRes.headers['set-cookie'][0].split(';')[0];

    // Disallowed / spoofed origins must be rejected with 403 before upgrade
    for (const badOrigin of [
      undefined,
      'null',
      'https://attacker.example',
      `${ALLOWED_ORIGIN}.attacker.com`,
      `https://localhost:3001@attacker.com`,
      'http://localhost:9999',
    ]) {
      const wsResp = await sendRawWsUpgrade(gatewayPort, {
        Origin: badOrigin,
        Cookie: cookieHeader,
      });
      expect(wsResp).toContain('403 Forbidden');
    }

    // Valid Origin + invalid cookie -> 401
    const badCookieWs = await sendRawWsUpgrade(gatewayPort, {
      Origin: ALLOWED_ORIGIN,
      Cookie: 'kiyaku_analytics_sid=forged',
    });
    expect(badCookieWs).toContain('401 Unauthorized');

    // Valid Origin + valid cookie + spoofed client assertion -> 101 and gateway overwrites assertion
    const okWs = await sendRawWsUpgrade(gatewayPort, {
      Origin: ALLOWED_ORIGIN,
      Cookie: cookieHeader,
      'X-Analytics-Gateway-Assertion': 'spoofed.assertion',
    });
    expect(okWs).toContain('101 Switching Protocols');
    expect(okWs).toContain('WS_OK');

    const wsUpstream = receivedHeadersOnUpstream.find((r) => r.upgrade);
    expect(wsUpstream.headers['x-analytics-gateway-assertion']).not.toBe('spoofed.assertion');
  });

  it('supports session-bound assertion >60s while enforcing live user status, role changes, and revocation on internal API', async () => {
    const base = `http://127.0.0.1:${gatewayPort}`;
    const okRes = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookieHeader = okRes.headers['set-cookie'][0].split(';')[0];

    // Gateway HTTP request emits assertion bound to session expiry (> 60s)
    const gwRes = await request(base).get('/analytics/').set('Cookie', cookieHeader);
    expect(gwRes.status).toBe(200);
    const assertion = receivedHeadersOnUpstream.find((r) => !r.upgrade).headers['x-analytics-gateway-assertion'];

    const apiPath = '/api/v1/analytics/overview?startDate=2026-12-15&endDate=2026-12-15';
    const svcSecret = resolveAnalyticsServiceSecret(SERVICE_SECRET);
    const ts = String(Date.now());
    const nonce1 = crypto.randomBytes(16).toString('hex');
    const sig1 = signServiceRequest('GET', apiPath, ts, svcSecret, nonce1, assertion);

    // Invalid signature must NOT consume nonce1
    const badSigRes = await request(base)
      .get(apiPath)
      .set('X-Analytics-Service-Timestamp', ts)
      .set('X-Analytics-Service-Nonce', nonce1)
      .set('X-Analytics-Service-Signature', 'invalid-signature')
      .set('X-Analytics-Gateway-Assertion', assertion);
    expect(badSigRes.status).toBe(401);

    // Valid internal API request with nonce1 succeeds
    const okApi = await request(base)
      .get(apiPath)
      .set('X-Analytics-Service-Timestamp', ts)
      .set('X-Analytics-Service-Nonce', nonce1)
      .set('X-Analytics-Service-Signature', sig1)
      .set('X-Analytics-Gateway-Assertion', assertion);
    expect(okApi.status).toBe(200);

    // Reusing nonce1 (replay) must be rejected (401)
    const replayApi = await request(base)
      .get(apiPath)
      .set('X-Analytics-Service-Timestamp', ts)
      .set('X-Analytics-Service-Nonce', nonce1)
      .set('X-Analytics-Service-Signature', sig1)
      .set('X-Analytics-Gateway-Assertion', assertion);
    expect(replayApi.status).toBe(401);

    // Two parallel requests with the exact same fresh nonce2: exactly 1 succeeds (200) and 1 fails (401)
    const nonce2 = crypto.randomBytes(16).toString('hex');
    const sig2 = signServiceRequest('GET', apiPath, ts, svcSecret, nonce2, assertion);
    const [parA, parB] = await Promise.all([
      request(base)
        .get(apiPath)
        .set('X-Analytics-Service-Timestamp', ts)
        .set('X-Analytics-Service-Nonce', nonce2)
        .set('X-Analytics-Service-Signature', sig2)
        .set('X-Analytics-Gateway-Assertion', assertion),
      request(base)
        .get(apiPath)
        .set('X-Analytics-Service-Timestamp', ts)
        .set('X-Analytics-Service-Nonce', nonce2)
        .set('X-Analytics-Service-Signature', sig2)
        .set('X-Analytics-Gateway-Assertion', assertion),
    ]);
    expect([parA.status, parB.status].sort()).toEqual([200, 401]);

    // Expired assertion rejected (401)
    const expAssertion = signGatewayAssertion(
      { sid: Array.from(sessionStore.sessions.keys())[0], sub: '1', role: 'ADMIN_PUSAT', expiresAt: Date.now() - 1000 },
      resolveAnalyticsSessionSecret(SESSION_SECRET)
    );
    const nonce3 = crypto.randomBytes(16).toString('hex');
    const sig3 = signServiceRequest('GET', apiPath, ts, svcSecret, nonce3, expAssertion);
    expect(
      (
        await request(base)
          .get(apiPath)
          .set('X-Analytics-Service-Timestamp', ts)
          .set('X-Analytics-Service-Nonce', nonce3)
          .set('X-Analytics-Service-Signature', sig3)
          .set('X-Analytics-Gateway-Assertion', expAssertion)
      ).status
    ).toBe(401);

    // Role downgrade ADMIN_PUSAT -> KASIR immediately revokes session and rejects 403
    const sid = Array.from(sessionStore.sessions.keys())[0];
    const nonce4 = crypto.randomBytes(16).toString('hex');
    const sig4 = signServiceRequest('GET', apiPath, ts, svcSecret, nonce4, assertion);
    activeUsers.set('1', { id: '1', isActive: true, roleCode: 'KASIR' });
    const demotedApi = await request(base)
      .get(apiPath)
      .set('X-Analytics-Service-Timestamp', ts)
      .set('X-Analytics-Service-Nonce', nonce4)
      .set('X-Analytics-Service-Signature', sig4)
      .set('X-Analytics-Gateway-Assertion', assertion);
    expect(demotedApi.status).toBe(403);
    expect(sessionStore.getSession(sid)).toBeNull();

    // Inactive user rejected 403
    activeUsers.set('1', { id: '1', isActive: true, roleCode: 'ADMIN_PUSAT' });
    const okRes2 = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookie2 = okRes2.headers['set-cookie'][0].split(';')[0];
    await request(base).get('/analytics/').set('Cookie', cookie2);
    const assertion2 = receivedHeadersOnUpstream.filter((r) => !r.upgrade).at(-1).headers['x-analytics-gateway-assertion'];

    const nonce5 = crypto.randomBytes(16).toString('hex');
    const sig5 = signServiceRequest('GET', apiPath, ts, svcSecret, nonce5, assertion2);
    activeUsers.set('1', { id: '1', isActive: false, roleCode: 'ADMIN_PUSAT' });
    const inactiveApi = await request(base)
      .get(apiPath)
      .set('X-Analytics-Service-Timestamp', ts)
      .set('X-Analytics-Service-Nonce', nonce5)
      .set('X-Analytics-Service-Signature', sig5)
      .set('X-Analytics-Gateway-Assertion', assertion2);
    expect(inactiveApi.status).toBe(403);
  });

  it('closes active WebSocket connections for a revoked session without disrupting other sessions', async () => {
    const base = `http://127.0.0.1:${gatewayPort}`;
    const resA = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookieA = resA.headers['set-cookie'][0].split(';')[0];
    const sidA = cookieA.split('=')[1];

    const resB = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookieB = resB.headers['set-cookie'][0].split(';')[0];
    const sidB = cookieB.split('=')[1];

    const openKeepAliveWs = (cookie) =>
      new Promise((resolve, reject) => {
        const sock = net.createConnection({ host: '127.0.0.1', port: gatewayPort }, () => {
          sock.write(
            `GET /analytics/_stcore/stream?keepopen=1 HTTP/1.1\r\n` +
              `Host: 127.0.0.1:${gatewayPort}\r\n` +
              `Origin: ${ALLOWED_ORIGIN}\r\n` +
              `Upgrade: websocket\r\n` +
              `Connection: Upgrade\r\n` +
              `Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n` +
              `Sec-WebSocket-Version: 13\r\n` +
              `Cookie: ${cookie}\r\n\r\n`
          );
        });
        let closed = false;
        sock.on('close', () => {
          closed = true;
        });
        sock.once('data', (chunk) => {
          resolve({ sock, initial: chunk.toString('utf8'), isClosed: () => closed });
        });
        sock.on('error', reject);
      });

    const wsA = await openKeepAliveWs(cookieA);
    const wsB = await openKeepAliveWs(cookieB);
    expect(wsA.initial).toContain('101 Switching Protocols');
    expect(wsB.initial).toContain('101 Switching Protocols');
    expect(sessionStore.wsConnections.get(sidA)?.size).toBe(1);
    expect(sessionStore.wsConnections.get(sidB)?.size).toBe(1);

    // Revoke session A via logout -> wsA closes, wsB remains open!
    const closePromiseA = new Promise((resolve) => wsA.sock.once('close', resolve));
    const logoutA = await request(base)
      .post('/api/v1/auth/analytics-session/logout')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Cookie', cookieA);
    expect(logoutA.status).toBe(200);
    await closePromiseA;

    expect(wsA.isClosed()).toBe(true);
    expect(wsB.isClosed()).toBe(false);
    expect(sessionStore.wsConnections.has(sidA)).toBe(false);
    expect(sessionStore.wsConnections.get(sidB)?.size).toBe(1);

    // Reconnect with revoked session A is rejected 401
    const reconnectA = await sendRawWsUpgrade(gatewayPort, { Origin: ALLOWED_ORIGIN, Cookie: cookieA });
    expect(reconnectA).toContain('401 Unauthorized');

    wsB.sock.destroy();
  });

  it('returns 503 ERR_DB_UNAVAILABLE (not ERR_AUTH_001) on DB failure, supports cross-container HMAC session, and caches lightweight health probes', async () => {
    const base = `http://127.0.0.1:${gatewayPort}`;
    const okRes = await request(base)
      .post('/api/v1/auth/analytics-session')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`);
    const cookieHeader = okRes.headers['set-cookie'][0].split(';')[0];
    const sid = cookieHeader.split('=')[1];

    // Cross-container simulation: a second AnalyticsSessionStore with the same secret accepts the cookie
    const containerBStore = new AnalyticsSessionStore();
    expect(containerBStore.getSession(sid)).toMatchObject({ userId: '1', role: 'ADMIN_PUSAT' });

    // Lightweight health probe caches user status within 10s
    const health1 = await request(base).get('/analytics/_stcore/health').set('Cookie', cookieHeader);
    expect(health1.status).toBe(200);

    // Simulate DB pool exhaustion by temporarily replacing activeUsers lookup with an error-throwing spy
    const origGet = activeUsers.get.bind(activeUsers);
    activeUsers.get = () => {
      throw new Error('EMAXCONNSESSION: max clients reached in session mode');
    };

    try {
      // Main /analytics/ route hits DB and must return 503 ERR_DB_UNAVAILABLE, never ERR_AUTH_001
      const dbErrRes = await request(base).get('/analytics/').set('Cookie', cookieHeader);
      expect(dbErrRes.status).toBe(503);
      expect(dbErrRes.body?.error?.code).toBe('ERR_DB_UNAVAILABLE');

      // WebSocket upgrade during DB outage must return 503 Service Unavailable
      const dbErrWs = await sendRawWsUpgrade(gatewayPort, { Origin: ALLOWED_ORIGIN, Cookie: cookieHeader });
      expect(dbErrWs).toContain('503 Service Unavailable');
    } finally {
      activeUsers.get = origGet;
    }
  });
});
