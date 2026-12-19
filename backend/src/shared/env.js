import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendEnvPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: backendEnvPath });

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().max(65535).default(5700),
    HOST: z.string().trim().min(1).default('localhost'),
    DATABASE_URL: z.string().trim().min(1).optional(),
    PGHOST: z.string().trim().min(1).optional(),
    PGPORT: z.coerce.number().int().positive().max(65535).default(5432),
    PGUSER: z.string().trim().min(1).optional(),
    PGPASSWORD: z.string().optional(),
    PGDATABASE: z.string().trim().min(1).optional(),
    DB_SSL_CA_PATH: z.string().trim().min(1).optional(),
    DB_SSL_CA_PEM: z.string().trim().min(1).optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(15).default(5),
    JWT_SECRET: z.string().min(16).optional(),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
    CORS_ORIGINS: z.string().trim().default('http://localhost:3001,http://localhost:5173'),
    FASTAPI_CHAT_URL: z.string().trim().url().optional(),
    FASTAPI_SERVICE_TOKEN: z.string().trim().min(32).optional(),
    GEMINI_API_KEY: z.string().trim().min(1).optional(),
    ORDER_READER_URL: z
      .string()
      .trim()
      .url()
      .default('https://kiyaku-order-reader-api.vercel.app/parse-order'),
    ORDER_READER_API_KEY: z.string().trim().min(1).optional(),
    ANALYTICS_INTERNAL_URL: z.string().trim().url().default('http://127.0.0.1:8501'),
    ANALYTICS_GATEWAY_ENABLED: z.enum(['true', 'false']).default('true'),
    ANALYTICS_SESSION_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    ANALYTICS_SESSION_SECRET: z.string().min(16).optional(),
    ANALYTICS_SERVICE_SECRET: z.string().min(16).optional(),
    ANALYTICS_COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'test') {
      const hasConnectionString = Boolean(data.DATABASE_URL);
      const hasPgVars = Boolean(data.PGHOST && data.PGUSER && data.PGDATABASE);
      if (!hasConnectionString && !hasPgVars) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Either DATABASE_URL or PGHOST, PGUSER, and PGDATABASE must be set',
          path: ['DATABASE_URL'],
        });
      }
    }

    if (data.FASTAPI_CHAT_URL && !data.FASTAPI_SERVICE_TOKEN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'FASTAPI_SERVICE_TOKEN is required when FASTAPI_CHAT_URL is configured',
        path: ['FASTAPI_SERVICE_TOKEN'],
      });
    }

    if (data.NODE_ENV === 'production' && !data.JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'JWT_SECRET is required in production',
        path: ['JWT_SECRET'],
      });
    }
  });

/**
 * Parse comma-separated CORS origin list.
 * @param {string} raw
 * @returns {string[]}
 */
export function parseCorsOrigins(raw = '') {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Parse and validate environment variables fail-fast using Zod.
 * @param {Record<string, string | undefined>} source
 */
export function parseEnv(source = process.env) {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
