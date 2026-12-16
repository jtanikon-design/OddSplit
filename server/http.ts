import type { IncomingMessage, ServerResponse } from 'http';
import { ServiceConfigError } from './kv.ts';
import { RoomServiceError } from './roomService.ts';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  params?: Record<string, string | undefined>;
}

export interface ApiResponse extends ServerResponse {
  status?(code: number): ApiResponse;
  json?(data: unknown): void;
}

function parseAllowedOrigins(): Set<string> | null {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (raw === '*') return null;
  const defaults = ['https://odd-split.vercel.app'];
  if (process.env.APP_URL) {
    try {
      defaults.push(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  if (!raw) {
    return new Set(defaults);
  }
  const configured = raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return new Set([...defaults, ...configured]);
}

export function isOriginAllowed(
  originHeader: string | undefined,
  hostHeader: string | undefined
): boolean {
  if (!originHeader) return true;
  const allowedOrigins = parseAllowedOrigins();
  if (allowedOrigins === null) return true;
  const normalized = originHeader.trim().replace(/\/+$/, '');
  if (allowedOrigins.has(normalized)) return true;

  if (hostHeader) {
    try {
      const originHost = new URL(normalized).host;
      if (originHost === hostHeader) return true;
    } catch {
      // ignore malformed origin
    }
  }

  if (
    process.env.ALLOW_VERCEL_PREVIEWS === 'true' &&
    /^https:\/\/odd-split-[a-z0-9-]+\.vercel\.app$/i.test(normalized)
  ) {
    return true;
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

export function applyCors(req: ApiRequest, res: ApiResponse): boolean {
  const originHeader =
    typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;

  if (originHeader && isOriginAllowed(originHeader, hostHeader)) {
    const allowedOrigins = parseAllowedOrigins();
    res.setHeader(
      'Access-Control-Allow-Origin',
      allowedOrigins === null ? '*' : originHeader
    );
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

export function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function isAblyErrorInfo(
  err: unknown
): err is { name?: string; code: number; statusCode: number; message: string } {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as Record<string, unknown>;
  return (
    typeof candidate.code === 'number' &&
    typeof candidate.statusCode === 'number' &&
    typeof candidate.message === 'string'
  );
}

export function sendError(res: ApiResponse, err: unknown): void {
  if (err instanceof RoomServiceError || err instanceof ServiceConfigError) {
    sendJson(res, err.statusCode, {
      error: err.message,
      code: err.code,
    });
    return;
  }
  if (isAblyErrorInfo(err)) {
    console.error('[OddSplit Ably API error]', {
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
    });
    const status =
      err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 502;
    sendJson(res, status, {
      error: err.message,
      code: `ABLY_${err.code}`,
    });
    return;
  }
  console.error('[OddSplit API error]', err);
  sendJson(res, 500, {
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  });
}

export async function readJsonBody<T extends Record<string, unknown>>(
  req: ApiRequest
): Promise<T> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as T;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as T) : ({} as T);
    } catch {
      return {} as T;
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf-8'));
      return parsed && typeof parsed === 'object' ? (parsed as T) : ({} as T);
    } catch {
      return {} as T;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 256 * 1024) {
      throw new RoomServiceError('PAYLOAD_TOO_LARGE', 'Request body too large.', 413);
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {} as T;
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
    return parsed && typeof parsed === 'object' ? (parsed as T) : ({} as T);
  } catch {
    throw new RoomServiceError('INVALID_JSON', 'Malformed JSON request body.', 400);
  }
}

export function getQueryParam(req: ApiRequest, name: string): string {
  const fromQuery = req.query?.[name];
  if (typeof fromQuery === 'string') return fromQuery;
  if (Array.isArray(fromQuery) && fromQuery[0]) return fromQuery[0];

  const urlStr = req.url || '';
  const qIdx = urlStr.indexOf('?');
  if (qIdx >= 0) {
    const params = new URLSearchParams(urlStr.slice(qIdx + 1));
    return params.get(name) || '';
  }
  return '';
}
