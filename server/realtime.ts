import {
  createHttpClient,
  type PubSubHttpClient,
  type TokenRequest,
} from '@ably/pubsub-server';
import { isProductionRuntime, ServiceConfigError } from './kv.ts';

export type RealtimePublisher = (
  roomCode: string,
  eventName: string,
  payload: unknown
) => Promise<void>;

let cachedAblyHttp: PubSubHttpClient | null = null;
let cachedApiKey = '';
let customPublisher: RealtimePublisher | null = null;
let warnedMissingAbly = false;

function cleanAblyKey(): string {
  const val = process.env.ABLY_API_KEY?.trim() || '';
  if (!val || /^MY_/i.test(val) || !val.includes(':')) return '';
  return val;
}

export function isAblyConfigured(): boolean {
  return Boolean(cleanAblyKey());
}

export function getAblyServerClient(): PubSubHttpClient {
  const key = cleanAblyKey();
  if (!key) {
    throw new ServiceConfigError(
      'ABLY_NOT_CONFIGURED',
      'Missing or invalid ABLY_API_KEY environment variable on the server.',
      503
    );
  }
  if (!cachedAblyHttp || cachedApiKey !== key) {
    // @ably/pubsub-server createHttpClient identifies traffic as a trusted server
    // via Ably-Agent, exempting server calls from MAU counting and clientId limits.
    cachedAblyHttp = createHttpClient({ key });
    cachedApiKey = key;
  }
  return cachedAblyHttp;
}

export function roomChannelName(code: string): string {
  return `room:${code.trim().toUpperCase()}`;
}

export async function publishRoomEvent(
  roomCode: string,
  eventName: string,
  payload: unknown
): Promise<void> {
  if (customPublisher) {
    await customPublisher(roomCode, eventName, payload);
    return;
  }

  if (!isAblyConfigured()) {
    if (isProductionRuntime()) {
      throw new ServiceConfigError(
        'ABLY_NOT_CONFIGURED',
        'Missing ABLY_API_KEY environment variable on the server.',
        503
      );
    }
    if (!warnedMissingAbly) {
      warnedMissingAbly = true;
      console.warn(
        '[OddSplit] ABLY_API_KEY is not set; skipping Ably publish in local non-production mode.'
      );
    }
    return;
  }

  const ably = getAblyServerClient();
  const channel = ably.channels.get(roomChannelName(roomCode));
  await channel.publish(eventName, payload);
}

export async function createScopedAblyTokenRequest(
  roomCode: string,
  playerId: string
): Promise<TokenRequest> {
  const ably = getAblyServerClient();
  const normalizedCode = roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    throw new ServiceConfigError('INVALID_ROOM_CODE', 'Invalid room code.', 400);
  }
  if (!playerId || playerId.includes('*')) {
    throw new ServiceConfigError('INVALID_PLAYER_ID', 'Invalid player identifier.', 400);
  }

  const channel = roomChannelName(normalizedCode);
  return await ably.auth.createTokenRequest({
    clientId: playerId,
    capability: {
      [channel]: ['subscribe', 'presence'],
    },
    ttl: 60 * 60 * 1000,
  });
}

export async function getAblyChannelPresenceIds(roomCode: string): Promise<Set<string> | null> {
  if (!isAblyConfigured()) return null;
  try {
    const ably = getAblyServerClient();
    const page = await ably.channels.get(roomChannelName(roomCode)).presence.get();
    const ids = new Set<string>();
    for (const member of page.items) {
      if (member.clientId) {
        ids.add(member.clientId);
      }
    }
    return ids;
  } catch {
    return null;
  }
}

export function setRealtimePublisherForTests(publisher: RealtimePublisher | null): void {
  customPublisher = publisher;
}
