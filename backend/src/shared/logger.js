import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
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
    ],
    censor: '[REDACTED]',
  },
});
