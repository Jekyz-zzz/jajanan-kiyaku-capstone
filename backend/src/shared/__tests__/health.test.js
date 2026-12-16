import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { LOG_REDACT_PATHS } from '../logger.js';
import { parseEnv } from '../env.js';

describe('Environment validation (fail-fast)', () => {
  it('throws when database configuration is missing outside test env', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        PORT: '5700',
      })
    ).toThrow(/DATABASE_URL|PGHOST/);
  });

  it('throws when PORT is invalid', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        PORT: 'not-a-port',
      })
    ).toThrow(/Invalid environment configuration/);
  });

  it('accepts valid PG* variables without DATABASE_URL', () => {
    const parsed = parseEnv({
      NODE_ENV: 'development',
      PORT: '5700',
      PGHOST: 'localhost',
      PGUSER: 'postgres',
      PGDATABASE: 'kiyaku_be',
    });

    expect(parsed.PORT).toBe(5700);
    expect(parsed.PGDATABASE).toBe('kiyaku_be');
  });
});

describe('Health & readiness probes', () => {
  it('GET /healthz returns 200 OK with standard envelope', async () => {
    const app = createApp({ checkDb: async () => {} });
    const res = await request(app).get('/healthz');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ok' },
    });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('GET /readyz returns 200 OK when database connection succeeds', async () => {
    const app = createApp({ checkDb: async () => {} });
    const res = await request(app).get('/readyz');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { status: 'ready', database: 'connected' },
    });
  });

  it('GET /readyz returns 503 when database connection fails', async () => {
    const app = createApp({
      checkDb: async () => {
        throw new Error('connection refused');
      },
    });
    const res = await request(app).get('/readyz');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_SYS_001',
        message: 'Database is not ready',
      },
    });
  });

  it('returns 404 envelope for unknown routes', async () => {
    const app = createApp({ checkDb: async () => {} });
    const res = await request(app).get('/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'ERR_NOT_FOUND_001',
        message: 'Route not found',
      },
    });
  });
});

describe('Logger redaction', () => {
  it('redacts ORDER_READER_API_KEY and DB_SSL_CA_PEM without breaking normal logging', () => {
    const chunks = [];
    const dest = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk.toString());
        cb();
      },
    });

    expect(LOG_REDACT_PATHS).toContain('ORDER_READER_API_KEY');
    expect(LOG_REDACT_PATHS).toContain('DB_SSL_CA_PEM');

    const testLogger = pino(
      {
        level: 'info',
        redact: { paths: LOG_REDACT_PATHS, censor: '[REDACTED]' },
      },
      dest
    );

    testLogger.info(
      {
        ORDER_READER_API_KEY: 'super-secret-api-key',
        DB_SSL_CA_PEM: '-----BEGIN CERTIFICATE-----\nSECRET\n-----END CERTIFICATE-----',
        nested: { ORDER_READER_API_KEY: 'nested-secret', DB_SSL_CA_PEM: 'nested-pem' },
        safeField: 'visible-value',
      },
      'redaction check'
    );

    const parsed = JSON.parse(chunks.join(''));
    expect(parsed.ORDER_READER_API_KEY).toBe('[REDACTED]');
    expect(parsed.DB_SSL_CA_PEM).toBe('[REDACTED]');
    expect(parsed.nested.ORDER_READER_API_KEY).toBe('[REDACTED]');
    expect(parsed.nested.DB_SSL_CA_PEM).toBe('[REDACTED]');
    expect(parsed.safeField).toBe('visible-value');
  });
});
