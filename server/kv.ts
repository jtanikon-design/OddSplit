import { Redis } from '@upstash/redis';

export class ServiceConfigError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(code: string, message: string, statusCode = 503) {
    super(message);
    this.name = 'ServiceConfigError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface KvClient {
  readonly backend: 'upstash' | 'memory';
  get<T>(key: string): Promise<T | null>;
  mget<T>(...keys: string[]): Promise<(T | null)[]>;
  set(key: string, value: unknown, opts?: { ex?: number; nx?: boolean }): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  sadd(key: string, ...members: string[]): Promise<number>;
  srem(key: string, ...members: string[]): Promise<number>;
  smembers(key: string): Promise<string[]>;
  hget<T>(key: string, field: string): Promise<T | null>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hdel(key: string, ...fields: string[]): Promise<number>;
  hgetall<T>(key: string): Promise<Record<string, T>>;
  expire(key: string, seconds: number): Promise<void>;
}

function cleanEnv(name: string): string {
  const val = process.env[name]?.trim() || '';
  if (!val || /^MY_/i.test(val)) return '';
  return val;
}

function decodeStoredValue<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }
  return raw as T;
}

class UpstashKvClient implements KvClient {
  public readonly backend = 'upstash' as const;
  private redis: Redis;

  constructor(url: string, token: string) {
    this.redis = new Redis({ url, token });
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    return decodeStoredValue<T>(raw);
  }

  async mget<T>(...keys: string[]): Promise<(T | null)[]> {
    if (keys.length === 0) return [];
    const raws = await this.redis.mget<unknown[]>(...keys);
    return Array.isArray(raws) ? raws.map((raw) => decodeStoredValue<T>(raw)) : keys.map(() => null);
  }

  async set(key: string, value: unknown, opts?: { ex?: number; nx?: boolean }): Promise<boolean> {
    const serialized = JSON.stringify(value);
    const hasEx = typeof opts?.ex === 'number' && opts.ex > 0;
    const hasNx = Boolean(opts?.nx);

    let result: unknown;
    if (hasEx && hasNx) {
      result = await this.redis.set(key, serialized, { ex: opts!.ex!, nx: true });
    } else if (hasEx) {
      result = await this.redis.set(key, serialized, { ex: opts!.ex! });
    } else if (hasNx) {
      result = await this.redis.set(key, serialized, { nx: true });
    } else {
      result = await this.redis.set(key, serialized);
    }

    return result === 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0;
    return await this.redis.del(...keys);
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    if (members.length === 0) return 0;
    return await this.redis.sadd(key, members[0], ...members.slice(1));
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    if (members.length === 0) return 0;
    return await this.redis.srem(key, ...members);
  }

  async smembers(key: string): Promise<string[]> {
    const result = await this.redis.smembers(key);
    return Array.isArray(result) ? result.map(String) : [];
  }

  async hget<T>(key: string, field: string): Promise<T | null> {
    const raw = await this.redis.hget(key, field);
    return decodeStoredValue<T>(raw);
  }

  async hset(key: string, field: string, value: unknown): Promise<void> {
    await this.redis.hset(key, { [field]: JSON.stringify(value) });
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    if (fields.length === 0) return 0;
    return await this.redis.hdel(key, ...fields);
  }

  async hgetall<T>(key: string): Promise<Record<string, T>> {
    const raw = await this.redis.hgetall<Record<string, unknown>>(key);
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, T> = {};
    for (const [k, v] of Object.entries(raw)) {
      const decoded = decodeStoredValue<T>(v);
      if (decoded !== null) {
        out[k] = decoded;
      }
    }
    return out;
  }

  async expire(key: string, seconds: number): Promise<void> {
    if (seconds > 0) {
      await this.redis.expire(key, seconds);
    }
  }
}

export class MemoryKvClient implements KvClient {
  public readonly backend = 'memory' as const;
  private strings = new Map<string, { value: string; expiresAt: number | null }>();
  private sets = new Map<string, { members: Set<string>; expiresAt: number | null }>();
  private hashes = new Map<string, { fields: Map<string, string>; expiresAt: number | null }>();

  private isExpired(expiresAt: number | null): boolean {
    return expiresAt !== null && Date.now() > expiresAt;
  }

  private pruneKey(key: string): void {
    const s = this.strings.get(key);
    if (s && this.isExpired(s.expiresAt)) this.strings.delete(key);
    const setEntry = this.sets.get(key);
    if (setEntry && this.isExpired(setEntry.expiresAt)) this.sets.delete(key);
    const hashEntry = this.hashes.get(key);
    if (hashEntry && this.isExpired(hashEntry.expiresAt)) this.hashes.delete(key);
  }

  async get<T>(key: string): Promise<T | null> {
    this.pruneKey(key);
    const entry = this.strings.get(key);
    if (!entry) return null;
    return decodeStoredValue<T>(entry.value);
  }

  async mget<T>(...keys: string[]): Promise<(T | null)[]> {
    return Promise.all(keys.map((key) => this.get<T>(key)));
  }

  async set(key: string, value: unknown, opts?: { ex?: number; nx?: boolean }): Promise<boolean> {
    this.pruneKey(key);
    if (opts?.nx && this.strings.has(key)) {
      return false;
    }
    const expiresAt = opts?.ex && opts.ex > 0 ? Date.now() + opts.ex * 1000 : null;
    this.strings.set(key, { value: JSON.stringify(value), expiresAt });
    return true;
  }

  async del(...keys: string[]): Promise<number> {
    let count = 0;
    for (const key of keys) {
      let deleted = false;
      if (this.strings.delete(key)) deleted = true;
      if (this.sets.delete(key)) deleted = true;
      if (this.hashes.delete(key)) deleted = true;
      if (deleted) count += 1;
    }
    return count;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    this.pruneKey(key);
    let entry = this.sets.get(key);
    if (!entry) {
      entry = { members: new Set(), expiresAt: null };
      this.sets.set(key, entry);
    }
    let added = 0;
    for (const member of members) {
      if (!entry.members.has(member)) {
        entry.members.add(member);
        added += 1;
      }
    }
    return added;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    this.pruneKey(key);
    const entry = this.sets.get(key);
    if (!entry) return 0;
    let removed = 0;
    for (const member of members) {
      if (entry.members.delete(member)) removed += 1;
    }
    return removed;
  }

  async smembers(key: string): Promise<string[]> {
    this.pruneKey(key);
    const entry = this.sets.get(key);
    return entry ? Array.from(entry.members) : [];
  }

  async hget<T>(key: string, field: string): Promise<T | null> {
    this.pruneKey(key);
    const entry = this.hashes.get(key);
    if (!entry) return null;
    const raw = entry.fields.get(field);
    if (raw === undefined) return null;
    return decodeStoredValue<T>(raw);
  }

  async hset(key: string, field: string, value: unknown): Promise<void> {
    this.pruneKey(key);
    let entry = this.hashes.get(key);
    if (!entry) {
      entry = { fields: new Map(), expiresAt: null };
      this.hashes.set(key, entry);
    }
    entry.fields.set(field, JSON.stringify(value));
  }

  async hdel(key: string, ...fields: string[]): Promise<number> {
    this.pruneKey(key);
    const entry = this.hashes.get(key);
    if (!entry) return 0;
    let removed = 0;
    for (const f of fields) {
      if (entry.fields.delete(f)) removed += 1;
    }
    return removed;
  }

  async hgetall<T>(key: string): Promise<Record<string, T>> {
    this.pruneKey(key);
    const entry = this.hashes.get(key);
    if (!entry) return {};
    const out: Record<string, T> = {};
    for (const [field, raw] of entry.fields.entries()) {
      const decoded = decodeStoredValue<T>(raw);
      if (decoded !== null) out[field] = decoded;
    }
    return out;
  }

  async expire(key: string, seconds: number): Promise<void> {
    const expiresAt = seconds > 0 ? Date.now() + seconds * 1000 : null;
    const s = this.strings.get(key);
    if (s) s.expiresAt = expiresAt;
    const setEntry = this.sets.get(key);
    if (setEntry) setEntry.expiresAt = expiresAt;
    const hashEntry = this.hashes.get(key);
    if (hashEntry) hashEntry.expiresAt = expiresAt;
  }
}

let cachedKv: KvClient | null = null;
let warnedMemoryKv = false;

export function isProductionRuntime(): boolean {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function isUpstashConfigured(): boolean {
  return Boolean(cleanEnv('UPSTASH_REDIS_REST_URL') && cleanEnv('UPSTASH_REDIS_REST_TOKEN'));
}

export function getKvClient(): KvClient {
  if (cachedKv) return cachedKv;

  const url = cleanEnv('UPSTASH_REDIS_REST_URL');
  const token = cleanEnv('UPSTASH_REDIS_REST_TOKEN');
  if (url && token) {
    cachedKv = new UpstashKvClient(url, token);
    return cachedKv;
  }

  if (isProductionRuntime()) {
    throw new ServiceConfigError(
      'UPSTASH_REDIS_NOT_CONFIGURED',
      'Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN environment variables.',
      503
    );
  }

  if (!warnedMemoryKv) {
    warnedMemoryKv = true;
    console.warn(
      '[OddSplit] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set; using in-memory KV store for local development.'
    );
  }
  cachedKv = new MemoryKvClient();
  return cachedKv;
}

export function setKvClientForTests(client: KvClient): void {
  cachedKv = client;
}

export function resetKvClientForTests(): void {
  cachedKv = null;
}
