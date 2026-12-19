import http from 'node:http';
import express from 'express';
import { env, parseCorsOrigins } from '../../shared/env.js';
import { logger } from '../../shared/logger.js';
import {
  defaultAnalyticsSessionStore,
  isAllowedOrigin,
  resolveAnalyticsSessionSecret,
  signGatewayAssertion,
  validateAnalyticsSessionRequest,
} from '../auth/analytics-session.js';
import { authRepository } from '../auth/auth.repository.js';

const STRIPPED_HEADERS = new Set([
  'authorization',
  'cookie',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-analytics-gateway-assertion',
  'x-analytics-service-signature',
  'x-analytics-service-timestamp',
  'connection',
]);

function buildFrameAncestorsCsp() {
  const origins = parseCorsOrigins(env.CORS_ORIGINS).filter((o) => o && o !== '*');
  const sources = ["'self'", ...origins];
  return `frame-ancestors ${sources.join(' ')}`;
}

function buildUpstreamHeaders(req, session, sessionSecret) {
  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (STRIPPED_HEADERS.has(lower) || value === undefined) continue;
    headers[lower] = value;
  }
  const target = new URL(env.ANALYTICS_INTERNAL_URL);
  headers.host = target.host;
  headers['x-forwarded-for'] = req.socket?.remoteAddress || '127.0.0.1';
  headers['x-forwarded-proto'] = req.secure ? 'https' : 'http';
  headers['x-analytics-gateway-assertion'] = signGatewayAssertion(
    {
      sid: session.sessionId,
      sub: session.userId,
      role: session.role,
      expiresAt: session.expiresAt,
    },
    resolveAnalyticsSessionSecret(sessionSecret)
  );
  return headers;
}

export function createAnalyticsGatewayRouter({
  targetUrl = env.ANALYTICS_INTERNAL_URL,
  sessionStore = defaultAnalyticsSessionStore,
  findUserAuthStatusById = authRepository.findUserAuthStatusById,
  sessionSecret,
  timeoutMs = 15_000,
} = {}) {
  const router = express.Router();
  const parsedTarget = new URL(targetUrl);

  router.use(async (req, res) => {
    res.removeHeader('X-Frame-Options');
    res.setHeader('Content-Security-Policy', buildFrameAncestorsCsp());
    res.setHeader('Cache-Control', 'no-store');

    if (env.ANALYTICS_GATEWAY_ENABLED !== 'true') {
      return res.status(503).json({
        success: false,
        error: { code: 'ERR_SYS_001', message: 'Analytics gateway is disabled' },
      });
    }

    let authResult;
    try {
      authResult = await validateAnalyticsSessionRequest(req, {
        sessionStore,
        findUserAuthStatusById,
      });
    } catch (err) {
      logger.error({ err }, 'Analytics gateway session validation error');
      return res.status(503).json({
        success: false,
        error: { code: 'ERR_SYS_001', message: 'Unable to validate analytics session' },
      });
    }

    if (!authResult.valid) {
      return res.status(authResult.status).json({
        success: false,
        error: { code: authResult.code, message: authResult.message },
      });
    }

    const upstreamPath = req.originalUrl || '/analytics';
    const headers = buildUpstreamHeaders(req, authResult.session, sessionSecret);
    headers.host = parsedTarget.host;

    const proxyReq = http.request(
      {
        hostname: parsedTarget.hostname,
        port: parsedTarget.port || 80,
        path: upstreamPath,
        method: req.method,
        headers,
        timeout: timeoutMs,
      },
      (proxyRes) => {
        const resHeaders = { ...proxyRes.headers };
        delete resHeaders['x-frame-options'];
        resHeaders['content-security-policy'] = buildFrameAncestorsCsp();
        resHeaders['cache-control'] = 'no-store';
        res.writeHead(proxyRes.statusCode || 502, resHeaders);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('timeout', () => {
      proxyReq.destroy(new Error('Upstream analytics timeout'));
    });

    proxyReq.on('error', (err) => {
      logger.warn({ err: err.message }, 'Analytics upstream proxy error');
      if (!res.headersSent) {
        res.status(503).json({
          success: false,
          error: {
            code: 'ERR_SYS_001',
            message: 'Analytics dashboard service is temporarily unavailable',
          },
        });
      } else {
        res.end();
      }
    });

    req.pipe(proxyReq);
    return undefined;
  });

  return router;
}

export function attachAnalyticsGatewayUpgrade(
  server,
  {
    targetUrl = env.ANALYTICS_INTERNAL_URL,
    sessionStore = defaultAnalyticsSessionStore,
    findUserAuthStatusById = authRepository.findUserAuthStatusById,
    sessionSecret,
    idleTimeoutMs = 120_000,
  } = {}
) {
  const parsedTarget = new URL(targetUrl);

  const handler = async (req, socket, head) => {
    const reqPath = req.url || '';
    if (!reqPath.startsWith('/analytics')) {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const allowedOrigins = new Set(parseCorsOrigins(env.CORS_ORIGINS).filter((o) => o && o !== '*'));
    if (!isAllowedOrigin(req.headers?.origin, allowedOrigins)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (env.ANALYTICS_GATEWAY_ENABLED !== 'true') {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    let authResult;
    try {
      authResult = await validateAnalyticsSessionRequest(req, {
        sessionStore,
        findUserAuthStatusById,
      });
    } catch {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!authResult.valid) {
      const reason = authResult.status === 503 ? 'Service Unavailable' : authResult.status === 403 ? 'Forbidden' : 'Unauthorized';
      socket.write(`HTTP/1.1 ${authResult.status} ${reason}\r\nConnection: close\r\n\r\n`);
      socket.destroy();
      return;
    }

    const headers = buildUpstreamHeaders(req, authResult.session, sessionSecret);
    headers.host = parsedTarget.host;
    headers.connection = 'Upgrade';
    headers.upgrade = req.headers.upgrade || 'websocket';

    const proxyReq = http.request({
      hostname: parsedTarget.hostname,
      port: parsedTarget.port || 80,
      path: reqPath,
      method: 'GET',
      headers,
    });

    proxyReq.on('upgrade', (proxyRes, proxySocket, proxyHead) => {
      const statusLine = `HTTP/1.1 101 Switching Protocols\r\n`;
      const rawHeaders = Object.entries(proxyRes.headers)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}\r\n`)
        .join('');
      socket.write(`${statusLine}${rawHeaders}\r\n`);

      if (head?.length) proxySocket.write(head);
      if (proxyHead?.length) socket.write(proxyHead);

      socket.setTimeout(idleTimeoutMs);
      proxySocket.setTimeout(idleTimeoutMs);

      const remainingMs = Math.max(0, authResult.session.expiresAt - Date.now());
      const sessionExpiryTimer = setTimeout(() => {
        sessionStore.revokeSession(authResult.session.sessionId);
      }, remainingMs);
      if (typeof sessionExpiryTimer.unref === 'function') {
        sessionExpiryTimer.unref();
      }

      const unregister = sessionStore.registerWebSocket(authResult.session.sessionId, {
        clientSocket: socket,
        upstreamSocket: proxySocket,
        timer: sessionExpiryTimer,
      });

      socket.pipe(proxySocket);
      proxySocket.pipe(socket);

      const cleanup = () => {
        clearTimeout(sessionExpiryTimer);
        unregister();
        socket.destroy();
        proxySocket.destroy();
      };
      socket.on('close', cleanup);
      proxySocket.on('close', cleanup);
      socket.on('error', cleanup);
      proxySocket.on('error', cleanup);
      socket.on('timeout', cleanup);
      proxySocket.on('timeout', cleanup);
    });

    proxyReq.on('response', (proxyRes) => {
      socket.write(`HTTP/1.1 ${proxyRes.statusCode || 502} Bad Gateway\r\nConnection: close\r\n\r\n`);
      socket.destroy();
    });

    proxyReq.on('error', () => {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
    });

    proxyReq.end();
  };

  server.on('upgrade', handler);
  return () => server.off('upgrade', handler);
}
