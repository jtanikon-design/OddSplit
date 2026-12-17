import crypto from 'crypto';
import {
  buildPromptLookup,
  getApexBonus,
  getTierPoints,
  matchAnswer,
} from '../shared/scoring.ts';
import {
  PROMPT_MAP,
  QUESTION_PACKS,
  selectPromptsWithHistory,
  toPublicPromptInfo,
} from '../shared/questions.ts';
import type {
  AnswerEntry,
  Language,
  PlayerPublic,
  PlayerRoundScoreBreakdown,
  PlayerStats,
  PublicRoomListing,
  RevealAnswerEntry,
  RoomPhase,
  RoomSettings,
  RoomStateSnapshot,
  RoundRevealPayload,
} from '../shared/types.ts';
import type { TokenRequest } from '@ably/pubsub-server';
import { getKvClient } from './kv.ts';
import {
  createScopedAblyTokenRequest,
  getAblyChannelPresenceIds,
  isAblyConfigured,
  publishRoomEvent,
} from './realtime.ts';

const MAX_PLAYERS = 20;
const ROOM_TTL_SEC = 6 * 60 * 60; // 6 hours
const PRESENCE_STALE_MS = 35_000;
const INACTIVE_PRESENCE_CHECK_MS = 25_000;
const ROOM_INACTIVE_MS = 45_000;
const HOST_DISCONNECT_GRACE_MS = 30_000;
const PUBLIC_ROOMS_KEY = 'oddsplit:rooms:public';
const PLAYER_COLORS = [
  '#2563EB',
  '#E11D48',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#EA580C',
  '#4F46E5',
  '#0D9488',
];
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomServiceError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = 'RoomServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface StoredSubmission {
  canonical: string;
  displayWord: string;
  submittedAt: number;
}

export interface PersistedPlayer {
  id: string;
  token: string;
  nickname: string;
  color: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  isLateSpectator: boolean;
  stats: PlayerStats;
  lastSeenAt: number;
  disconnectedAt: number | null;
}

export interface PersistedRoom {
  code: string;
  phase: RoomPhase;
  stateVersion?: number;
  settings: RoomSettings;
  players: PersistedPlayer[];
  promptIds: string[];
  usedPromptIds?: string[];
  currentRound: number;
  roundId?: string | null;
  roundStartedAt?: number | null;
  roundEndsAt: number | null;
  reveal: RoundRevealPayload | null;
  createdAt: number;
  updatedAt: number;
}

function roomKey(code: string): string {
  return `oddsplit:room:${code}`;
}

function subsKey(code: string, round: number): string {
  return `oddsplit:room:${code}:subs:${round}`;
}

function finalizeLockKey(code: string, round: number): string {
  return `oddsplit:room:${code}:finalize_lock:${round}`;
}

export function normalizeRoomCode(raw: string | undefined): string {
  return (raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function emptyStats(): PlayerStats {
  return {
    uniqueCount: 0,
    jinxedCount: 0,
    crownCount: 0,
    totalAnswers: 0,
    bestAnswer: null,
  };
}

function sanitizeNickname(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  return clean || `Player ${Math.floor(100 + Math.random() * 899)}`;
}

function sanitizeClientId(raw: string | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(trimmed)) return null;
  return trimmed;
}

function defaultSettings(partial?: Partial<RoomSettings>): RoomSettings {
  const validPacks = QUESTION_PACKS.map((p) => p.id);
  const packIds =
    partial?.packIds && Array.isArray(partial.packIds) && partial.packIds.length > 0
      ? partial.packIds.filter((id) => validPacks.includes(id))
      : validPacks;

  const rounds = [3, 5, 7, 10].includes(Number(partial?.rounds))
    ? Number(partial?.rounds)
    : 5;
  const roundDurationSec = [20, 30, 45, 60].includes(Number(partial?.roundDurationSec))
    ? Number(partial?.roundDurationSec)
    : 30;
  const scoringPreset =
    partial?.scoringPreset === 'high_stakes' ||
    partial?.scoringPreset === 'balanced' ||
    partial?.scoringPreset === 'classic'
      ? partial.scoringPreset
      : 'classic';
  const language: Language =
    partial?.language === 'es' ||
    partial?.language === 'fr' ||
    partial?.language === 'de' ||
    partial?.language === 'en'
      ? partial.language
      : 'en';

  return {
    rounds,
    roundDurationSec,
    packIds: packIds.length > 0 ? packIds : validPacks,
    scoringPreset,
    allowLateJoin: partial?.allowLateJoin ?? true,
    privacy: partial?.privacy === 'private' ? 'private' : 'public',
    language,
  };
}

function randomRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ROOM_ALPHABET[crypto.randomInt(0, ROOM_ALPHABET.length)];
  }
  return code;
}

function toPublicPlayer(
  p: PersistedPlayer,
  counts: Record<string, number>
): PlayerPublic {
  return {
    id: p.id,
    nickname: p.nickname,
    color: p.color,
    score: p.score,
    connected: p.connected,
    isHost: p.isHost,
    submittedCount: counts[p.id] ?? 0,
    isLateSpectator: p.isLateSpectator,
    stats: p.stats,
  };
}

async function loadRoundCountsAndMine(
  code: string,
  round: number,
  playerId: string | null
): Promise<{
  counts: Record<string, number>;
  mySubmissions: { canonical: string; displayWord: string }[];
}> {
  if (round <= 0) {
    return { counts: {}, mySubmissions: [] };
  }
  const kv = getKvClient();
  const all = await kv.hgetall<StoredSubmission[]>(subsKey(code, round));
  const counts: Record<string, number> = {};
  for (const [pid, list] of Object.entries(all)) {
    counts[pid] = Array.isArray(list) ? list.length : 0;
  }
  const mineRaw = playerId && Array.isArray(all[playerId]) ? all[playerId] : [];
  const mySubmissions = mineRaw.map((s) => ({
    canonical: s.canonical,
    displayWord: s.displayWord,
  }));
  return { counts, mySubmissions };
}

function buildSnapshot(
  room: PersistedRoom,
  counts: Record<string, number>,
  forPlayerId = '',
  mySubmissions: { canonical: string; displayWord: string }[] = []
): RoomStateSnapshot {
  const promptId =
    room.currentRound > 0 ? room.promptIds[room.currentRound - 1] : undefined;
  const promptDef = promptId ? PROMPT_MAP.get(promptId) : undefined;
  const stateVersion =
    typeof room.stateVersion === 'number' && Number.isFinite(room.stateVersion)
      ? room.stateVersion
      : 1;

  return {
    code: room.code,
    phase: room.phase,
    stateVersion,
    settings: room.settings,
    players: room.players.map((p) => toPublicPlayer(p, counts)),
    currentRound: room.currentRound,
    totalRounds: room.settings.rounds,
    roundId: room.roundId ?? null,
    roundStartedAt: room.roundStartedAt ?? null,
    roundEndsAt: room.roundEndsAt,
    roundDurationSec: room.settings.roundDurationSec,
    currentPrompt: promptDef ? toPublicPromptInfo(promptDef) : null,
    serverNow: Date.now(),
    myPlayerId: forPlayerId,
    mySubmissions,
    reveal: room.reveal,
  };
}

function assignHostIfNeeded(
  room: PersistedRoom,
  options?: { immediate?: boolean; now?: number }
): boolean {
  const currentHost = room.players.find((p) => p.isHost);
  if (currentHost && currentHost.connected) return false;

  const now = options?.now ?? Date.now();
  if (currentHost && !options?.immediate) {
    const offlineSince = currentHost.disconnectedAt ?? currentHost.lastSeenAt;
    if (now - offlineSince < HOST_DISCONNECT_GRACE_MS) {
      return false;
    }
  }

  const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
  if (!nextHost) return false;

  let changed = false;
  for (const p of room.players) {
    const shouldBeHost = p.id === nextHost.id;
    if (p.isHost !== shouldBeHost) {
      p.isHost = shouldBeHost;
      changed = true;
    }
  }
  return changed;
}

async function tryCreateInitialTokenRequest(
  roomCode: string,
  playerId: string
): Promise<TokenRequest | undefined> {
  if (!isAblyConfigured()) return undefined;
  try {
    return await createScopedAblyTokenRequest(roomCode, playerId);
  } catch {
    return undefined;
  }
}

function bumpStateVersion(room: PersistedRoom): number {
  const current =
    typeof room.stateVersion === 'number' && Number.isFinite(room.stateVersion)
      ? room.stateVersion
      : 0;
  const next = current + 1;
  room.stateVersion = next;
  return next;
}

async function saveRoom(room: PersistedRoom, syncPublicIndex = false): Promise<void> {
  const kv = getKvClient();
  bumpStateVersion(room);
  room.updatedAt = Date.now();
  const setPromise = kv.set(roomKey(room.code), room, { ex: ROOM_TTL_SEC });
  if (!syncPublicIndex) {
    await setPromise;
    return;
  }
  const indexPromise =
    room.settings.privacy === 'public'
      ? kv.sadd(PUBLIC_ROOMS_KEY, room.code)
      : kv.srem(PUBLIC_ROOMS_KEY, room.code);
  await Promise.all([setPromise, indexPromise]);
}

async function loadRoomOrThrow(rawCode: string | undefined): Promise<PersistedRoom> {
  const code = normalizeRoomCode(rawCode);
  if (!code) {
    throw new RoomServiceError('INVALID_ROOM_CODE', 'Please enter a valid 5-character room code.', 400);
  }
  const kv = getKvClient();
  const room = await kv.get<PersistedRoom>(roomKey(code));
  if (!room) {
    throw new RoomServiceError(
      'ROOM_NOT_FOUND',
      'Room not found. Check the 5-character code.',
      404
    );
  }
  return room;
}

function requirePlayerByToken(
  room: PersistedRoom,
  playerToken: string | undefined
): PersistedPlayer {
  const token = (playerToken || '').trim();
  if (!token) {
    throw new RoomServiceError('UNAUTHORIZED', 'Missing player token.', 401);
  }
  const player = room.players.find((p) => p.token === token);
  if (!player) {
    throw new RoomServiceError(
      'PLAYER_NOT_IN_ROOM',
      'You are not an active player in this room.',
      403
    );
  }
  return player;
}

function requireHostByToken(
  room: PersistedRoom,
  playerToken: string | undefined
): PersistedPlayer {
  const player = requirePlayerByToken(room, playerToken);
  if (!player.isHost) {
    throw new RoomServiceError('HOST_REQUIRED', 'Only the host can perform this action.', 403);
  }
  return player;
}

async function broadcastSanitizedRoomState(
  room: PersistedRoom,
  counts?: Record<string, number>
): Promise<void> {
  const resolvedCounts =
    counts ??
    (room.currentRound > 0
      ? (await loadRoundCountsAndMine(room.code, room.currentRound, null)).counts
      : {});
  const sharedSnapshot = buildSnapshot(room, resolvedCounts, '', []);
  await publishRoomEvent(room.code, 'room:state', sharedSnapshot);
}

async function deleteRoomCompletely(room: PersistedRoom): Promise<void> {
  const kv = getKvClient();
  const maxRounds = Math.max(room.settings.rounds, room.promptIds.length);
  await Promise.all([
    maxRounds > 0 ? clearRoundSubmissionKeys(room.code, maxRounds) : Promise.resolve(),
    kv.del(roomKey(room.code)),
    kv.srem(PUBLIC_ROOMS_KEY, room.code),
  ]);
}

function getLatestRoomActivityAt(room: PersistedRoom): number {
  let latest = Math.max(room.createdAt || 0, room.updatedAt || 0);
  for (const p of room.players) {
    if (p.lastSeenAt > latest) latest = p.lastSeenAt;
  }
  return latest;
}

export async function getPublicRooms(): Promise<PublicRoomListing[]> {
  const kv = getKvClient();
  const codes = await kv.smembers(PUBLIC_ROOMS_KEY);
  if (codes.length === 0) return [];

  const fetched = await kv.mget<PersistedRoom>(...codes.map((code) => roomKey(code)));
  const rooms = codes.map((code, idx) => ({
    code,
    room: fetched[idx] ?? null,
  }));

  const now = Date.now();
  const staleCodes: string[] = [];
  const inactiveRooms: PersistedRoom[] = [];
  const candidates: { room: PersistedRoom; latestSeenAt: number }[] = [];

  for (const { code, room } of rooms) {
    if (!room) {
      staleCodes.push(code);
      continue;
    }
    if (room.players.length === 0) {
      inactiveRooms.push(room);
      continue;
    }

    const latestSeenAt = getLatestRoomActivityAt(room);
    const connectedPlayers = room.players.filter((p) => p.connected);

    if (connectedPlayers.length === 0 && now - latestSeenAt > INACTIVE_PRESENCE_CHECK_MS) {
      inactiveRooms.push(room);
      continue;
    }

    if (room.settings.privacy !== 'public') {
      staleCodes.push(code);
      continue;
    }

    candidates.push({ room, latestSeenAt });
  }

  const presenceResults = await Promise.all(
    candidates.map(async ({ room, latestSeenAt }) => {
      if (now - latestSeenAt <= INACTIVE_PRESENCE_CHECK_MS) {
        return { room, latestSeenAt, activePresenceIds: null as Set<string> | null };
      }
      const activePresenceIds = await getAblyChannelPresenceIds(room.code);
      return { room, latestSeenAt, activePresenceIds };
    })
  );

  const listings: PublicRoomListing[] = [];

  for (const { room, latestSeenAt, activePresenceIds } of presenceResults) {
    const connectedPlayers = room.players.filter((p) => p.connected);

    if (now - latestSeenAt > INACTIVE_PRESENCE_CHECK_MS) {
      if (activePresenceIds !== null) {
        if (activePresenceIds.size === 0) {
          inactiveRooms.push(room);
          continue;
        }
      } else if (now - latestSeenAt > ROOM_INACTIVE_MS) {
        inactiveRooms.push(room);
        continue;
      }
    }

    if (connectedPlayers.length === 0) continue;
    if (room.players.length >= MAX_PLAYERS) continue;
    if (room.phase !== 'LOBBY' && !room.settings.allowLateJoin) continue;
    if (room.phase === 'GAME_OVER') continue;

    const activePlayers =
      activePresenceIds !== null
        ? connectedPlayers.filter(
            (p) => activePresenceIds.has(p.id) || now - p.lastSeenAt <= PRESENCE_STALE_MS
          )
        : connectedPlayers;
    const playerCount =
      activePlayers.length > 0
        ? activePlayers.length
        : activePresenceIds?.size || connectedPlayers.length;

    const host = room.players.find((p) => p.isHost) ?? activePlayers[0] ?? connectedPlayers[0];
    listings.push({
      code: room.code,
      hostName: host?.nickname ?? 'Host',
      playerCount,
      maxPlayers: MAX_PLAYERS,
      phase: room.phase,
      packIds: room.settings.packIds,
      language: room.settings.language,
      allowLateJoin: room.settings.allowLateJoin,
    });
  }

  await Promise.all([
    staleCodes.length > 0 ? kv.srem(PUBLIC_ROOMS_KEY, ...staleCodes) : Promise.resolve(0),
    ...inactiveRooms.map((room) => deleteRoomCompletely(room)),
  ]);

  return listings.sort((a, b) => b.playerCount - a.playerCount);
}

export async function findQuickPlayRoom(): Promise<PublicRoomListing | null> {
  const open = await getPublicRooms();
  const lobbyFirst = open.find((r) => r.phase === 'LOBBY');
  return lobbyFirst ?? open[0] ?? null;
}

export async function createRoom(payload: {
  nickname?: string;
  playerToken?: string;
  clientId?: string;
  settings?: Partial<RoomSettings>;
}): Promise<{
  code: string;
  playerToken: string;
  myPlayerId: string;
  ablyTokenRequest?: TokenRequest;
  snapshot: RoomStateSnapshot;
}> {
  const kv = getKvClient();
  const playerId = sanitizeClientId(payload.clientId) || crypto.randomUUID();
  const token = (payload.playerToken || '').trim() || crypto.randomUUID();
  const now = Date.now();

  const hostPlayer: PersistedPlayer = {
    id: playerId,
    token,
    nickname: sanitizeNickname(payload.nickname || ''),
    color: PLAYER_COLORS[0],
    score: 0,
    connected: true,
    isHost: true,
    isLateSpectator: false,
    stats: emptyStats(),
    lastSeenAt: now,
    disconnectedAt: null,
  };

  let createdRoom: PersistedRoom | null = null;
  for (let attempt = 0; attempt < 25; attempt++) {
    const code = randomRoomCode();
    const candidate: PersistedRoom = {
      code,
      phase: 'LOBBY',
      stateVersion: 1,
      settings: defaultSettings(payload.settings),
      players: [hostPlayer],
      promptIds: [],
      usedPromptIds: [],
      currentRound: 0,
      roundId: null,
      roundStartedAt: null,
      roundEndsAt: null,
      reveal: null,
      createdAt: now,
      updatedAt: now,
    };
    const acquired = await kv.set(roomKey(code), candidate, {
      ex: ROOM_TTL_SEC,
      nx: true,
    });
    if (acquired) {
      createdRoom = candidate;
      break;
    }
  }

  if (!createdRoom) {
    throw new RoomServiceError(
      'ROOM_CREATION_FAILED',
      'Unable to allocate a unique room code. Please retry.',
      503
    );
  }

  const [, ablyTokenRequest] = await Promise.all([
    createdRoom.settings.privacy === 'public'
      ? kv.sadd(PUBLIC_ROOMS_KEY, createdRoom.code)
      : Promise.resolve(0),
    tryCreateInitialTokenRequest(createdRoom.code, playerId),
  ]);

  const snapshot = buildSnapshot(createdRoom, {}, playerId, []);
  return {
    code: createdRoom.code,
    playerToken: token,
    myPlayerId: playerId,
    ablyTokenRequest,
    snapshot,
  };
}

export async function joinRoom(payload: {
  code?: string;
  nickname?: string;
  playerToken?: string;
  clientId?: string;
}): Promise<{
  code: string;
  playerToken: string;
  myPlayerId: string;
  ablyTokenRequest?: TokenRequest;
  snapshot: RoomStateSnapshot;
}> {
  const room = await loadRoomOrThrow(payload.code);
  const now = Date.now();
  const token = (payload.playerToken || '').trim();
  const existing = token ? room.players.find((p) => p.token === token) : undefined;

  if (existing) {
    existing.connected = true;
    existing.disconnectedAt = null;
    existing.lastSeenAt = now;
    if (payload.nickname && payload.nickname.trim()) {
      existing.nickname = sanitizeNickname(payload.nickname);
    }
    assignHostIfNeeded(room, { now });
    const [, { counts, mySubmissions }, ablyTokenRequest] = await Promise.all([
      saveRoom(room),
      loadRoundCountsAndMine(room.code, room.currentRound, existing.id),
      tryCreateInitialTokenRequest(room.code, existing.id),
    ]);
    await broadcastSanitizedRoomState(room, counts);

    return {
      code: room.code,
      playerToken: existing.token,
      myPlayerId: existing.id,
      ablyTokenRequest,
      snapshot: buildSnapshot(room, counts, existing.id, mySubmissions),
    };
  }

  if (room.players.length >= MAX_PLAYERS) {
    throw new RoomServiceError(
      'ROOM_FULL',
      'This room is at the maximum of 20 players.',
      409
    );
  }

  if (room.phase !== 'LOBBY' && !room.settings.allowLateJoin) {
    throw new RoomServiceError(
      'LATE_JOIN_DISABLED',
      'This game is already in progress and late join is disabled.',
      403
    );
  }

  const preferredClientId = sanitizeClientId(payload.clientId);
  const collidesWithAnother =
    preferredClientId !== null &&
    room.players.some((p) => p.id === preferredClientId);
  const playerId =
    preferredClientId && !collidesWithAnother
      ? preferredClientId
      : crypto.randomUUID();
  const newToken = token || crypto.randomUUID();
  const color = PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];

  const newPlayer: PersistedPlayer = {
    id: playerId,
    token: newToken,
    nickname: sanitizeNickname(payload.nickname || ''),
    color,
    score: 0,
    connected: true,
    isHost: false,
    isLateSpectator: room.phase === 'REVEAL' || room.phase === 'GAME_OVER',
    stats: emptyStats(),
    lastSeenAt: now,
    disconnectedAt: null,
  };

  room.players.push(newPlayer);
  assignHostIfNeeded(room, { now });
  const [, { counts }, ablyTokenRequest] = await Promise.all([
    saveRoom(room),
    loadRoundCountsAndMine(room.code, room.currentRound, playerId),
    tryCreateInitialTokenRequest(room.code, playerId),
  ]);
  await broadcastSanitizedRoomState(room, counts);

  return {
    code: room.code,
    playerToken: newToken,
    myPlayerId: playerId,
    ablyTokenRequest,
    snapshot: buildSnapshot(room, counts, playerId, []),
  };
}

export async function authorizeRealtime(payload: {
  code?: string;
  playerToken?: string;
}): Promise<{ roomCode: string; playerId: string }> {
  const room = await loadRoomOrThrow(payload.code);
  const player = requirePlayerByToken(room, payload.playerToken);
  return { roomCode: room.code, playerId: player.id };
}

export async function getRoomSnapshotForPlayer(payload: {
  code?: string;
  playerToken?: string;
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const player = requirePlayerByToken(room, payload.playerToken);
  const { counts, mySubmissions } = await loadRoundCountsAndMine(
    room.code,
    room.currentRound,
    player.id
  );
  return buildSnapshot(room, counts, player.id, mySubmissions);
}

export async function updateSettings(payload: {
  code?: string;
  playerToken?: string;
  settings?: Partial<RoomSettings>;
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const host = requireHostByToken(room, payload.playerToken);
  host.lastSeenAt = Date.now();
  room.settings = defaultSettings({ ...room.settings, ...(payload.settings || {}) });
  await saveRoom(room, true);

  const { counts, mySubmissions } = await loadRoundCountsAndMine(
    room.code,
    room.currentRound,
    host.id
  );
  await broadcastSanitizedRoomState(room, counts);
  return buildSnapshot(room, counts, host.id, mySubmissions);
}

export async function kickPlayer(payload: {
  code?: string;
  playerToken?: string;
  targetPlayerId?: string;
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const host = requireHostByToken(room, payload.playerToken);
  const targetId = (payload.targetPlayerId || '').trim();
  if (!targetId || targetId === host.id) {
    throw new RoomServiceError('INVALID_TARGET', 'Cannot remove this player.', 400);
  }

  const targetIdx = room.players.findIndex((p) => p.id === targetId);
  if (targetIdx === -1) {
    throw new RoomServiceError('TARGET_NOT_FOUND', 'Player not found in room.', 404);
  }

  room.players.splice(targetIdx, 1);
  if (room.currentRound > 0) {
    const kv = getKvClient();
    await kv.hdel(subsKey(room.code, room.currentRound), targetId);
  }
  await saveRoom(room);

  await publishRoomEvent(room.code, 'room:kicked', {
    targetPlayerId: targetId,
    message: 'You were removed from the room by the host.',
  });

  const { counts, mySubmissions } = await loadRoundCountsAndMine(
    room.code,
    room.currentRound,
    host.id
  );
  await broadcastSanitizedRoomState(room, counts);
  return buildSnapshot(room, counts, host.id, mySubmissions);
}

async function clearRoundSubmissionKeys(code: string, maxRounds: number): Promise<void> {
  if (maxRounds <= 0) return;
  const kv = getKvClient();
  const keys: string[] = [];
  for (let r = 1; r <= maxRounds; r++) {
    keys.push(subsKey(code, r));
  }
  await kv.del(...keys);
}

function advanceToNextRoundInMemory(room: PersistedRoom): void {
  room.currentRound += 1;
  if (room.currentRound > room.settings.rounds || room.currentRound > room.promptIds.length) {
    room.phase = 'GAME_OVER';
    room.roundId = null;
    room.roundStartedAt = null;
    room.roundEndsAt = null;
    return;
  }

  const startedAt = Date.now();
  room.phase = 'PLAYING';
  room.reveal = null;
  room.roundId = `${room.code}-r${room.currentRound}-${crypto.randomUUID().slice(0, 8)}`;
  room.roundStartedAt = startedAt;
  room.roundEndsAt = startedAt + room.settings.roundDurationSec * 1000;
  for (const p of room.players) {
    p.isLateSpectator = false;
  }
}

export async function startGame(payload: {
  code?: string;
  playerToken?: string;
  recentPromptIds?: string[];
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const host = requireHostByToken(room, payload.playerToken);
  host.lastSeenAt = Date.now();
  if (room.phase !== 'LOBBY') {
    throw new RoomServiceError('INVALID_PHASE', 'Game has already started.', 409);
  }

  const sanitizedRecent = Array.isArray(payload.recentPromptIds)
    ? payload.recentPromptIds.filter(
        (id): id is string => typeof id === 'string' && PROMPT_MAP.has(id)
      )
    : [];
  const { prompts, nextUsedPromptIds } = selectPromptsWithHistory(
    room.settings.packIds,
    room.settings.rounds,
    room.usedPromptIds ?? [],
    sanitizedRecent
  );
  const previousPromptCount = room.promptIds.length;
  const keysToClear =
    previousPromptCount > 0 ? Math.max(room.settings.rounds, previousPromptCount) : 0;

  room.promptIds = prompts.map((p) => p.id);
  room.usedPromptIds = nextUsedPromptIds;
  room.currentRound = 0;
  room.reveal = null;

  for (const p of room.players) {
    p.score = 0;
    p.isLateSpectator = false;
    p.stats = emptyStats();
  }

  advanceToNextRoundInMemory(room);
  if (keysToClear > 0) {
    await Promise.all([saveRoom(room), clearRoundSubmissionKeys(room.code, keysToClear)]);
  } else {
    await saveRoom(room);
  }
  await broadcastSanitizedRoomState(room, {});

  return buildSnapshot(room, {}, host.id, []);
}

export async function submitWord(payload: {
  code?: string;
  playerToken?: string;
  word?: string;
}): Promise<{
  ok: boolean;
  reason?: 'invalid' | 'duplicate' | 'round_ended';
  canonical?: string;
  displayWord?: string;
  input?: string;
  mySubmissions?: { canonical: string; displayWord: string }[];
}> {
  const room = await loadRoomOrThrow(payload.code);
  const player = requirePlayerByToken(room, payload.playerToken);
  const trimmed = typeof payload.word === 'string' ? payload.word.trim() : '';
  if (!trimmed) {
    return { ok: false, reason: 'invalid', input: '' };
  }

  if (room.phase !== 'PLAYING' || room.currentRound <= 0) {
    return { ok: false, reason: 'round_ended', input: trimmed };
  }

  if (room.roundEndsAt && Date.now() > room.roundEndsAt + 1000) {
    return { ok: false, reason: 'round_ended', input: trimmed };
  }

  const promptId = room.promptIds[room.currentRound - 1];
  const prompt = promptId ? PROMPT_MAP.get(promptId) : undefined;
  if (!prompt) {
    throw new RoomServiceError('PROMPT_MISSING', 'Active round prompt could not be found.', 500);
  }

  const lookup = buildPromptLookup(prompt);
  const matched = matchAnswer(trimmed, lookup);
  if (!matched) {
    return { ok: false, reason: 'invalid', input: trimmed };
  }

  const kv = getKvClient();
  const roundSubsKey = subsKey(room.code, room.currentRound);
  const currentSubs = (await kv.hget<StoredSubmission[]>(roundSubsKey, player.id)) ?? [];

  if (currentSubs.some((s) => s.canonical === matched.canonical)) {
    return {
      ok: false,
      reason: 'duplicate',
      input: matched.canonical,
      mySubmissions: currentSubs.map((s) => ({
        canonical: s.canonical,
        displayWord: s.displayWord,
      })),
    };
  }

  const nextSubs: StoredSubmission[] = [
    ...currentSubs,
    {
      canonical: matched.canonical,
      displayWord: matched.canonical,
      submittedAt: Date.now(),
    },
  ];
  await kv.hset(roundSubsKey, player.id, nextSubs);
  await kv.expire(roundSubsKey, ROOM_TTL_SEC);

  const allSubs = await kv.hgetall<StoredSubmission[]>(roundSubsKey);
  const counts: Record<string, number> = {};
  for (const p of room.players) {
    const list = allSubs[p.id];
    counts[p.id] = Array.isArray(list) ? list.length : 0;
  }

  await publishRoomEvent(room.code, 'room:activity', {
    roundNumber: room.currentRound,
    counts,
  });

  return {
    ok: true,
    canonical: matched.canonical,
    displayWord: matched.canonical,
    mySubmissions: nextSubs.map((s) => ({
      canonical: s.canonical,
      displayWord: s.displayWord,
    })),
  };
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function finalizeRound(payload: {
  code?: string;
  playerToken?: string;
  roundNumber?: number;
}): Promise<{
  finalized: boolean;
  alreadyFinalized: boolean;
  pending?: boolean;
  snapshot: RoomStateSnapshot;
}> {
  const initialRoom = await loadRoomOrThrow(payload.code);
  const caller = requirePlayerByToken(initialRoom, payload.playerToken);

  if (
    initialRoom.phase !== 'PLAYING' ||
    (typeof payload.roundNumber === 'number' &&
      payload.roundNumber > 0 &&
      initialRoom.currentRound !== payload.roundNumber)
  ) {
    const { counts, mySubmissions } = await loadRoundCountsAndMine(
      initialRoom.code,
      initialRoom.currentRound,
      caller.id
    );
    return {
      finalized: false,
      alreadyFinalized: true,
      snapshot: buildSnapshot(initialRoom, counts, caller.id, mySubmissions),
    };
  }

  if (initialRoom.roundEndsAt && Date.now() < initialRoom.roundEndsAt - 150) {
    throw new RoomServiceError(
      'ROUND_NOT_ENDED',
      'Round countdown has not expired yet.',
      409
    );
  }

  const targetRound = initialRoom.currentRound;
  const kv = getKvClient();
  const lockKey = finalizeLockKey(initialRoom.code, targetRound);
  const lockToken = crypto.randomUUID();
  const acquired = await kv.set(lockKey, lockToken, { nx: true, ex: 15 });

  if (!acquired) {
    for (let i = 0; i < 3; i++) {
      await delayMs(120);
      const refreshed = await loadRoomOrThrow(initialRoom.code);
      if (refreshed.phase !== 'PLAYING' || refreshed.currentRound !== targetRound) {
        const { counts, mySubmissions } = await loadRoundCountsAndMine(
          refreshed.code,
          refreshed.currentRound,
          caller.id
        );
        return {
          finalized: false,
          alreadyFinalized: true,
          snapshot: buildSnapshot(refreshed, counts, caller.id, mySubmissions),
        };
      }
    }
    const { counts, mySubmissions } = await loadRoundCountsAndMine(
      initialRoom.code,
      targetRound,
      caller.id
    );
    return {
      finalized: false,
      alreadyFinalized: false,
      pending: true,
      snapshot: buildSnapshot(initialRoom, counts, caller.id, mySubmissions),
    };
  }

  try {
    const room = await loadRoomOrThrow(initialRoom.code);
    if (room.phase !== 'PLAYING' || room.currentRound !== targetRound) {
      const { counts, mySubmissions } = await loadRoundCountsAndMine(
        room.code,
        room.currentRound,
        caller.id
      );
      return {
        finalized: false,
        alreadyFinalized: true,
        snapshot: buildSnapshot(room, counts, caller.id, mySubmissions),
      };
    }

    const promptId = room.promptIds[targetRound - 1];
    const prompt = promptId ? PROMPT_MAP.get(promptId) : undefined;
    if (!prompt) {
      throw new RoomServiceError('PROMPT_MISSING', 'Prompt definition missing.', 500);
    }

    const answerByCanonical = new Map<string, AnswerEntry>(
      prompt.answers.map((a) => [a.canonical, a])
    );
    const allSubs = await kv.hgetall<StoredSubmission[]>(subsKey(room.code, targetRound));

    const grouped = new Map<
      string,
      { entry: AnswerEntry; submitters: PersistedPlayer[] }
    >();

    for (const player of room.players) {
      const playerSubs = Array.isArray(allSubs[player.id]) ? allSubs[player.id] : [];
      const seenPlayerCanonicals = new Set<string>();
      for (const sub of playerSubs) {
        if (seenPlayerCanonicals.has(sub.canonical)) continue;
        const entry = answerByCanonical.get(sub.canonical);
        if (!entry) continue;
        seenPlayerCanonicals.add(sub.canonical);

        const existing = grouped.get(sub.canonical);
        if (existing) {
          existing.submitters.push(player);
        } else {
          grouped.set(sub.canonical, { entry, submitters: [player] });
        }
      }
    }

    // Highest base points among UNIQUE (unsplit) answers
    let highestUniqueBase = 0;
    for (const group of grouped.values()) {
      if (group.submitters.length === 1) {
        const pts = getTierPoints(group.entry.tier, room.settings.scoringPreset);
        if (pts > highestUniqueBase) {
          highestUniqueBase = pts;
        }
      }
    }

    const apexBonusVal = getApexBonus(room.settings.scoringPreset);
    const playerRoundScores: Record<string, PlayerRoundScoreBreakdown> = {};
    for (const p of room.players) {
      playerRoundScores[p.id] = { baseTotal: 0, apexBonus: 0, total: 0 };
    }

    const revealAnswers: RevealAnswerEntry[] = [];

    for (const [canonical, group] of grouped.entries()) {
      const basePoints = getTierPoints(group.entry.tier, room.settings.scoringPreset);
      const count = group.submitters.length;
      const isJinxed = count > 1;
      const splitPoints = Math.round(basePoints / count);
      const isApexUnique =
        !isJinxed && highestUniqueBase > 0 && basePoints === highestUniqueBase;
      const apexBonus = isApexUnique ? apexBonusVal : 0;

      for (const p of group.submitters) {
        const earned = splitPoints + apexBonus;
        p.score += earned;
        p.stats.totalAnswers += 1;
        if (isJinxed) {
          p.stats.jinxedCount += 1;
        } else {
          p.stats.uniqueCount += 1;
        }
        if (isApexUnique) {
          p.stats.crownCount += 1;
        }
        if (!p.stats.bestAnswer || earned > p.stats.bestAnswer.points) {
          p.stats.bestAnswer = { word: canonical, points: earned };
        }

        const rScore = playerRoundScores[p.id];
        if (rScore) {
          rScore.baseTotal += splitPoints;
          rScore.apexBonus += apexBonus;
          rScore.total += earned;
        }
      }

      revealAnswers.push({
        canonical,
        displayWord: canonical,
        tier: group.entry.tier,
        basePoints,
        splitPoints,
        isJinxed,
        isApexUnique,
        apexBonus,
        playerIds: group.submitters.map((s) => s.id),
        playerNames: group.submitters.map((s) => s.nickname),
      });
    }

    revealAnswers.sort((a, b) => {
      if (a.isApexUnique !== b.isApexUnique) return a.isApexUnique ? -1 : 1;
      if (a.isJinxed !== b.isJinxed) return a.isJinxed ? 1 : -1;
      return b.splitPoints + b.apexBonus - (a.splitPoints + a.apexBonus);
    });

    const submittedCanonicals = new Set(grouped.keys());
    const missedGems = prompt.answers
      .filter(
        (ans) =>
          !submittedCanonicals.has(ans.canonical) &&
          (ans.tier === 'mythic' || ans.tier === 'epic')
      )
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((ans) => ({
        word: ans.canonical,
        tier: ans.tier,
        basePoints: getTierPoints(ans.tier, room.settings.scoringPreset),
      }));

    room.phase = 'REVEAL';
    room.roundId = null;
    room.roundStartedAt = null;
    room.roundEndsAt = null;
    room.reveal = {
      roundNumber: targetRound,
      totalRounds: room.settings.rounds,
      promptId: prompt.id,
      promptTitle: prompt.title,
      packId: prompt.packId,
      answers: revealAnswers,
      playerRoundScores,
      missedGems,
    };

    await saveRoom(room);

    const counts: Record<string, number> = {};
    for (const p of room.players) {
      counts[p.id] = Array.isArray(allSubs[p.id]) ? allSubs[p.id].length : 0;
    }
    const mySubs = (allSubs[caller.id] ?? []).map((s) => ({
      canonical: s.canonical,
      displayWord: s.displayWord,
    }));

    await broadcastSanitizedRoomState(room, counts);

    return {
      finalized: true,
      alreadyFinalized: false,
      snapshot: buildSnapshot(room, counts, caller.id, mySubs),
    };
  } finally {
    await kv.del(lockKey);
  }
}

export async function nextRound(payload: {
  code?: string;
  playerToken?: string;
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const host = requireHostByToken(room, payload.playerToken);
  host.lastSeenAt = Date.now();
  if (room.phase !== 'REVEAL') {
    throw new RoomServiceError('INVALID_PHASE', 'Round is not in reveal phase.', 409);
  }

  advanceToNextRoundInMemory(room);
  await saveRoom(room);
  await broadcastSanitizedRoomState(room, {});

  return buildSnapshot(room, {}, host.id, []);
}

export async function playAgain(payload: {
  code?: string;
  playerToken?: string;
}): Promise<RoomStateSnapshot> {
  const room = await loadRoomOrThrow(payload.code);
  const host = requireHostByToken(room, payload.playerToken);
  host.lastSeenAt = Date.now();

  await clearRoundSubmissionKeys(room.code, Math.max(room.settings.rounds, room.promptIds.length));

  room.phase = 'LOBBY';
  room.currentRound = 0;
  room.roundId = null;
  room.roundStartedAt = null;
  room.roundEndsAt = null;
  room.promptIds = [];
  room.reveal = null;

  for (const p of room.players) {
    p.score = 0;
    p.isLateSpectator = false;
    p.stats = emptyStats();
  }

  await saveRoom(room, true);
  await broadcastSanitizedRoomState(room, {});

  return buildSnapshot(room, {}, host.id, []);
}

export async function leaveRoom(payload: {
  code?: string;
  playerToken?: string;
}): Promise<{ deleted: boolean }> {
  const code = normalizeRoomCode(payload.code);
  if (!code) return { deleted: false };

  const kv = getKvClient();
  const room = await kv.get<PersistedRoom>(roomKey(code));
  if (!room) return { deleted: true };

  const token = (payload.playerToken || '').trim();
  const idx = room.players.findIndex((p) => p.token === token);
  if (idx === -1) return { deleted: false };

  const [leaving] = room.players.splice(idx, 1);
  if (room.currentRound > 0) {
    await kv.hdel(subsKey(room.code, room.currentRound), leaving.id);
  }

  if (room.players.length === 0) {
    await deleteRoomCompletely(room);
    return { deleted: true };
  }

  if (leaving.isHost) {
    assignHostIfNeeded(room, { immediate: true });
  }
  await saveRoom(room);
  await broadcastSanitizedRoomState(room);
  return { deleted: false };
}

export async function heartbeatAndSyncPresence(payload: {
  code?: string;
  playerToken?: string;
  syncPresence?: boolean;
}): Promise<{ snapshot: RoomStateSnapshot; updated: boolean }> {
  const room = await loadRoomOrThrow(payload.code);
  const caller = requirePlayerByToken(room, payload.playerToken);
  const now = Date.now();
  let changed = false;

  if (!caller.connected || caller.disconnectedAt !== null) {
    caller.connected = true;
    caller.disconnectedAt = null;
    changed = true;
  }
  caller.lastSeenAt = now;

  if (payload.syncPresence) {
    const activePresenceIds = await getAblyChannelPresenceIds(room.code);
    if (activePresenceIds) {
      for (const p of room.players) {
        if (p.id === caller.id) continue;
        const present = activePresenceIds.has(p.id);
        if (present && !p.connected) {
          p.connected = true;
          p.disconnectedAt = null;
          p.lastSeenAt = now;
          changed = true;
        } else if (!present && p.connected && now - p.lastSeenAt > PRESENCE_STALE_MS) {
          p.connected = false;
          p.disconnectedAt = p.disconnectedAt ?? now;
          changed = true;
        }
      }
      if (assignHostIfNeeded(room, { now })) {
        changed = true;
      }
    }
  }

  if (changed) {
    await saveRoom(room);
  } else {
    // Refresh room TTL and lastSeenAt cleanly without triggering broadcasts
    const kv = getKvClient();
    await kv.set(roomKey(room.code), room, { ex: ROOM_TTL_SEC });
  }

  const { counts, mySubmissions } = await loadRoundCountsAndMine(
    room.code,
    room.currentRound,
    caller.id
  );
  if (changed) {
    await broadcastSanitizedRoomState(room, counts);
  }

  return {
    snapshot: buildSnapshot(room, counts, caller.id, mySubmissions),
    updated: changed,
  };
}
