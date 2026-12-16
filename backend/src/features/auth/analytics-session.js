import crypto from 'node:crypto';
import { env } from '../../shared/env.js';

export const ANALYTICS_SESSION_COOKIE = 'kiyaku_analytics_sid';
const DEV_FALLBACK_SESSION_SECRET = 'dev-only-analytics-session-secret-change';
const DEV_FALLBACK_SERVICE_SECRET = 'dev-only-analytics-service-secret-change';

export function resolveAnalyticsSessionSecret(overrideSecret) {
  if (overrideSecret) return overrideSecret;
  if (env.ANALYTICS_SESSION_SECRET) return env.ANALYTICS_SESSION_SECRET;
  if (env.NODE_ENV === 'production') {
    throw new Error('ANALYTICS_SESSION_SECRET is required in production');
  }
  return DEV_FALLBACK_SESSION_SECRET;
}

export function resolveAnalyticsServiceSecret(overrideSecret) {
  if (overrideSecret) return overrideSecret;
  if (env.ANALYTICS_SERVICE_SECRET) return env.ANALYTICS_SERVICE_SECRET;
  if (env.NODE_ENV === 'production') {
    throw new Error('ANALYTICS_SERVICE_SECRET is required in production');
  }
  return DEV_FALLBACK_SERVICE_SECRET;
}

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function closeSocketWithWs4401(sock) {
  if (!sock || sock.destroyed) return;
  try {
    if (sock.writable) {
      // WebSocket Close frame (FIN=1, opcode=0x8, len=2, code=4401 = 0x1131), no sensitive reason
      sock.write(Buffer.from([0x88, 0x02, 0x11, 0x31]));
    }
  } catch {
    // ignore write errors on closing socket
  } finally {
    sock.destroy();
  }
}

export class AnalyticsSessionStore {
  constructor() {
    this.sessions = new Map();
    this.wsConnections = new Map();
  }

  createSession({ userId, role, ttlSeconds = env.ANALYTICS_SESSION_TTL_SECONDS }) {
    this.pruneExpired();
    const sessionId = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const expiresAt = now + ttlSeconds * 1000;
    const record = {
      sessionId,
      userId: String(userId),
      role,
      createdAt: now,
      expiresAt,
    };
    this.sessions.set(sessionId, record);
    return record;
  }

  getSession(sessionId) {
    if (!sessionId || typeof sessionId !== 'string') return null;
    const record = this.sessions.get(sessionId);
    if (!record) return null;
    if (Date.now() >= record.expiresAt) {
      this.revokeSession(sessionId);
      return null;
    }
    return record;
  }

  registerWebSocket(sessionId, entry) {
    if (!sessionId || !this.getSession(sessionId)) {
      return () => {};
    }
    let set = this.wsConnections.get(sessionId);
    if (!set) {
      set = new Set();
      this.wsConnections.set(sessionId, set);
    }
    set.add(entry);
    return () => {
      const current = this.wsConnections.get(sessionId);
      if (!current) return;
      current.delete(entry);
      if (current.size === 0) {
        this.wsConnections.delete(sessionId);
      }
    };
  }

  closeSessionWebSockets(sessionId) {
    const set = this.wsConnections.get(sessionId);
    if (!set) return 0;
    let closed = 0;
    for (const entry of Array.from(set)) {
      if (entry.timer) clearTimeout(entry.timer);
      closeSocketWithWs4401(entry.clientSocket);
      if (entry.upstreamSocket && !entry.upstreamSocket.destroyed) {
        entry.upstreamSocket.destroy();
      }
      closed += 1;
    }
    this.wsConnections.delete(sessionId);
    return closed;
  }

  revokeSession(sessionId) {
    if (!sessionId) return false;
    this.closeSessionWebSockets(sessionId);
    return this.sessions.delete(sessionId);
  }

  revokeByUserId(userId) {
    const target = String(userId);
    let removed = 0;
    for (const [sid, record] of this.sessions.entries()) {
      if (record.userId === target) {
        this.revokeSession(sid);
        removed += 1;
      }
    }
    return removed;
  }

  pruneExpired() {
    const now = Date.now();
    for (const [sid, record] of this.sessions.entries()) {
      if (now >= record.expiresAt) {
        this.revokeSession(sid);
      }
    }
  }
}

export class InMemoryNonceStore {
  constructor() {
    this.used = new Map();
  }

  /**
   * Atomically check and consume a nonce within a single Node.js process.
   * @param {string} nonceKey
   * @param {number} expiresAtMs
   * @returns {boolean} true if fresh and consumed, false if already used
   */
  consume(nonceKey, expiresAtMs) {
    this.pruneExpired();
    if (!nonceKey || this.used.has(nonceKey)) {
      return false;
    }
    this.used.set(nonceKey, expiresAtMs);
    return true;
  }

  pruneExpired() {
    const now = Date.now();
    for (const [key, exp] of this.used.entries()) {
      if (now >= exp) {
        this.used.delete(key);
      }
    }
  }
}

export const defaultAnalyticsSessionStore = new AnalyticsSessionStore();
export const defaultAnalyticsNonceStore = new InMemoryNonceStore();

function signHmacToken(payloadObj, secret) {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifyHmacToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.exp !== 'number' || Date.now() >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isAllowedOrigin(rawOrigin, allowedOrigins) {
  if (!rawOrigin || typeof rawOrigin !== 'string') return false;
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null') return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const allowedSet = allowedOrigins instanceof Set ? allowedOrigins : new Set(allowedOrigins);
    return allowedSet.has(parsed.origin);
  } catch {
    return false;
  }
}

export function signGatewayAssertion({ sid, sub, role, expiresAt }, secret, ttlMs = 60_000) {
  const maxAllowedExp = Date.now() + env.ANALYTICS_SESSION_TTL_SECONDS * 1000;
  const exp = typeof expiresAt === 'number' && Number.isFinite(expiresAt)
    ? Math.min(expiresAt, maxAllowedExp)
    : Date.now() + ttlMs;
  return signHmacToken({ sid, sub: String(sub), role, exp }, secret);
}

export function verifyGatewayAssertion(token, secret) {
  const payload = verifyHmacToken(token, secret);
  if (!payload || !payload.sid || !payload.sub || payload.role !== 'ADMIN_PUSAT') {
    return null;
  }
  return payload;
}

const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export function isValidServiceNonce(nonce) {
  return typeof nonce === 'string' && NONCE_PATTERN.test(nonce);
}

export function signServiceRequest(method, pathWithQuery, timestampMs, secret, nonce = '', gatewayAssertion = '') {
  const canonical = `${timestampMs}.${nonce}.${String(method).toUpperCase()}.${pathWithQuery}.${gatewayAssertion}`;
  return crypto.createHmac('sha256', secret).update(canonical).digest('base64url');
}

export function verifyServiceRequest(
  method,
  pathWithQuery,
  timestampHeader,
  signatureHeader,
  secret,
  { nonceHeader = '', gatewayAssertion = '', maxSkewMs = 60_000 } = {}
) {
  if (!timestampHeader || !signatureHeader || !isValidServiceNonce(nonceHeader) || !gatewayAssertion) {
    return false;
  }
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > maxSkewMs) return false;

  const expected = signServiceRequest(method, pathWithQuery, ts, secret, nonceHeader, gatewayAssertion);
  const a = Buffer.from(String(signatureHeader), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function validateAnalyticsSessionRequest(
  req,
  {
    sessionStore = defaultAnalyticsSessionStore,
    findUserAuthStatusById,
  } = {}
) {
  const cookies = parseCookies(req.headers?.cookie);
  const sid = cookies[ANALYTICS_SESSION_COOKIE];
  if (!sid) {
    return { valid: false, status: 401, code: 'ERR_AUTH_001', message: 'Missing analytics session' };
  }

  const session = sessionStore.getSession(sid);
  if (!session) {
    return { valid: false, status: 401, code: 'ERR_AUTH_001', message: 'Invalid or expired analytics session' };
  }

  if (session.role !== 'ADMIN_PUSAT') {
    sessionStore.revokeSession(sid);
    return { valid: false, status: 403, code: 'ERR_AUTH_002', message: 'Admin Pusat access required' };
  }

  if (typeof findUserAuthStatusById === 'function') {
    const userStatus = await findUserAuthStatusById(session.userId);
    if (!userStatus || userStatus.isActive !== true || userStatus.roleCode !== 'ADMIN_PUSAT') {
      sessionStore.revokeSession(sid);
      return { valid: false, status: 403, code: 'ERR_AUTH_002', message: 'Analytics session revoked due to role or account status' };
    }
  }

  return { valid: true, session };
}
