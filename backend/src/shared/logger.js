import pino from 'pino';
import { env } from './env.js';

export const LOG_REDACT_PATHS = [
  'req.headers.authorization',
  'password',
  'passwordHash',
  '*.password',
  '*.passwordHash',
  'token',
  '*.token',
  'DATABASE_URL',
  'TEST_DATABASE_URL',
  'GEMINI_API_KEY',
  '*.GEMINI_API_KEY',
  'x-goog-api-key',
  'headers["x-goog-api-key"]',
  '*.headers["x-goog-api-key"]',
  'ORDER_READER_API_KEY',
  '*.ORDER_READER_API_KEY',
  'DB_SSL_CA_PEM',
  '*.DB_SSL_CA_PEM',
];

export const LOG_REDACT_OPTIONS = {
  paths: LOG_REDACT_PATHS,
  censor: '[REDACTED]',
};

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
  redact: LOG_REDACT_OPTIONS,
});
