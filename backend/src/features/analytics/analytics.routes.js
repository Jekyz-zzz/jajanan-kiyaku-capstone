import express from 'express';
import { createAuthenticateMiddleware, requireRole } from '../../shared/auth.middleware.js';
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import {
  defaultAnalyticsNonceStore,
  defaultAnalyticsSessionStore,
  resolveAnalyticsServiceSecret,
  resolveAnalyticsSessionSecret,
  verifyGatewayAssertion,
  verifyServiceRequest,
} from '../auth/analytics-session.js';
import { authRepository } from '../auth/auth.repository.js';
import { createAnalyticsControllers } from './analytics.controller.js';

export function createAnalyticsAuthMiddleware({
  jwtSecret,
  sessionStore = defaultAnalyticsSessionStore,
  nonceStore = defaultAnalyticsNonceStore,
  findUserAuthStatusById = authRepository.findUserAuthStatusById,
  serviceSecret,
  sessionSecret,
} = {}) {
  const jwtAuth = createAuthenticateMiddleware({ jwtSecret });
  const adminOnly = requireRole('ADMIN_PUSAT');

  return async (req, res, next) => {
    const svcSig = req.headers['x-analytics-service-signature'];
    const svcTs = req.headers['x-analytics-service-timestamp'];
    const svcNonce = req.headers['x-analytics-service-nonce'];
    const gwAssertion = req.headers['x-analytics-gateway-assertion'];

    if (svcSig || svcTs || svcNonce || gwAssertion) {
      const resolvedSvcSecret = resolveAnalyticsServiceSecret(serviceSecret);
      const resolvedGwSecret = resolveAnalyticsSessionSecret(sessionSecret);

      const sigValid = verifyServiceRequest(
        req.method,
        req.originalUrl,
        svcTs,
        svcSig,
        resolvedSvcSecret,
        { nonceHeader: svcNonce, gatewayAssertion: gwAssertion }
      );
      if (!sigValid) {
        return next(new UnauthorizedError('Invalid internal analytics service signature'));
      }

      const assertion = verifyGatewayAssertion(gwAssertion, resolvedGwSecret);
      if (!assertion) {
        return next(new UnauthorizedError('Invalid or expired analytics gateway assertion'));
      }

      const liveSession = sessionStore.getSession(assertion.sid);
      if (!liveSession || liveSession.userId !== assertion.sub || liveSession.role !== 'ADMIN_PUSAT') {
        return next(new ForbiddenError('Analytics gateway session is no longer active'));
      }

      if (assertion.exp > liveSession.expiresAt) {
        return next(new UnauthorizedError('Analytics gateway assertion exceeds session expiry'));
      }

      if (typeof findUserAuthStatusById === 'function') {
        const userStatus = await findUserAuthStatusById(liveSession.userId);
        if (!userStatus || userStatus.isActive !== true || userStatus.roleCode !== 'ADMIN_PUSAT') {
          sessionStore.revokeSession(liveSession.sessionId);
          return next(new ForbiddenError('Analytics session revoked due to role or account status'));
        }
      }

      const nonceExpiresAt = Math.max(Date.now() + 60_000, Number(svcTs) + 60_000);
      const consumed = nonceStore.consume(`${liveSession.sessionId}:${svcNonce}`, nonceExpiresAt);
      if (!consumed) {
        return next(new UnauthorizedError('Analytics service nonce has already been used'));
      }

      req.user = {
        id: liveSession.userId,
        role: 'ADMIN_PUSAT',
        authMethod: 'analytics-gateway-service',
      };
      return next();
    }

    return jwtAuth(req, res, (err) => {
      if (err) return next(err);
      return adminOnly(req, res, next);
    });
  };
}

export function createAnalyticsRouter({
  repo,
  jwtSecret,
  sessionStore,
  nonceStore,
  findUserAuthStatusById,
  serviceSecret,
  sessionSecret,
} = {}) {
  const router = express.Router();
  const analyticsAuth = createAnalyticsAuthMiddleware({
    jwtSecret,
    sessionStore,
    nonceStore,
    findUserAuthStatusById,
    serviceSecret,
    sessionSecret,
  });
  const controllers = createAnalyticsControllers(repo);

  router.use(analyticsAuth);

  router.get('/overview', controllers.overview);
  router.get('/daily-series', controllers.dailySeries);
  router.get('/products', controllers.products);

  return router;
}
