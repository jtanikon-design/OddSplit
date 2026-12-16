import crypto from 'crypto';
import type { WebSocket } from 'ws';
import {
  buildPromptLookup,
  getApexBonus,
  getTierPoints,
  matchAnswer,
} from '../shared/scoring.ts';
import {
  QUESTION_PACKS,
  selectPromptsForRoom,
  toPublicPromptInfo,
} from '../shared/questions.ts';
import type {
  AnswerEntry,
  Language,
  PlayerPublic,
  PlayerRoundScoreBreakdown,
  PlayerStats,
  PromptDefinition,
  PublicRoomListing,
  RevealAnswerEntry,
  RoomPhase,
  RoomSettings,
  RoomStateSnapshot,
  RoundRevealPayload,
} from '../shared/types.ts';

const MAX_PLAYERS = 20;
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

interface PlayerSubmission {
  canonical: string;
  displayWord: string;
  entry: AnswerEntry;
  submittedAt: number;
}

interface InternalPlayer {
  id: string;
  token: string;
  nickname: string;
  color: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  isLateSpectator: boolean;
  ws: WebSocket | null;
  submissions: PlayerSubmission[];
  stats: PlayerStats;
  disconnectedAt: number | null;
}

interface InternalRoom {
  code: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: Map<string, InternalPlayer>;
  prompts: PromptDefinition[];
  currentRound: number;
  roundEndsAt: number | null;
  currentLookup: Map<string, AnswerEntry> | null;
  roundTimer: ReturnType<typeof setTimeout> | null;
  hostTransferTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  reveal: RoundRevealPayload | null;
  createdAt: number;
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

function generateRoomCode(existing: Map<string, InternalRoom>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function sanitizeNickname(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  return clean || `Player ${Math.floor(100 + Math.random() * 899)}`;
}

function defaultSettings(partial?: Partial<RoomSettings>): RoomSettings {
  const validPacks = QUESTION_PACKS.map((p) => p.id);
  const packIds =
    partial?.packIds && partial.packIds.length > 0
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

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketIndex = new Map<WebSocket, { roomCode: string; playerId: string }>();

  private sendJson(ws: WebSocket | null, payload: unknown): void {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing sockets
    }
  }

  private toPublicPlayer(p: InternalPlayer): PlayerPublic {
    return {
      id: p.id,
      nickname: p.nickname,
      color: p.color,
      score: p.score,
      connected: p.connected,
      isHost: p.isHost,
      submittedCount: p.submissions.length,
      isLateSpectator: p.isLateSpectator,
      stats: p.stats,
    };
  }

  private buildSnapshot(room: InternalRoom, forPlayerId: string): RoomStateSnapshot {
    const me = room.players.get(forPlayerId);
    const activePrompt =
      room.currentRound > 0 && room.prompts[room.currentRound - 1]
        ? toPublicPromptInfo(room.prompts[room.currentRound - 1])
        : null;

    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: Array.from(room.players.values()).map((p) => this.toPublicPlayer(p)),
      currentRound: room.currentRound,
      totalRounds: room.settings.rounds,
      currentPrompt: activePrompt,
      roundEndsAt: room.roundEndsAt,
      serverNow: Date.now(),
      myPlayerId: forPlayerId,
      mySubmissions: me
        ? me.submissions.map((s) => ({
            canonical: s.canonical,
            displayWord: s.displayWord,
          }))
        : [],
      reveal: room.reveal,
    };
  }

  private broadcastState(room: InternalRoom): void {
    for (const player of room.players.values()) {
      if (player.ws && player.connected) {
        this.sendJson(player.ws, {
          type: 'room:state',
          snapshot: this.buildSnapshot(room, player.id),
        });
      }
    }
  }

  private broadcastActivity(room: InternalRoom): void {
    const counts: Record<string, number> = {};
    for (const player of room.players.values()) {
      counts[player.id] = player.submissions.length;
    }
    for (const player of room.players.values()) {
      if (player.ws && player.connected) {
        this.sendJson(player.ws, {
          type: 'room:activity',
          counts,
        });
      }
    }
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  private scheduleEmptyRoomCleanup(room: InternalRoom): void {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected) {
      room.cleanupTimer = setTimeout(() => {
        const stillEmpty = Array.from(room.players.values()).every((p) => !p.connected);
        if (stillEmpty) {
          this.clearRoomTimers(room);
          this.rooms.delete(room.code);
        }
      }, 5 * 60 * 1000);
    }
  }

  private assignHostIfNeeded(room: InternalRoom): void {
    const currentHost = Array.from(room.players.values()).find((p) => p.isHost);
    if (currentHost && currentHost.connected) return;

    const nextHost = Array.from(room.players.values()).find((p) => p.connected);
    if (nextHost) {
      for (const p of room.players.values()) {
        p.isHost = p.id === nextHost.id;
      }
    }
  }

  public getPublicRooms(): PublicRoomListing[] {
    const listings: PublicRoomListing[] = [];
    for (const room of this.rooms.values()) {
      if (room.settings.privacy !== 'public') continue;
      const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
      if (connectedPlayers.length === 0) continue;
      if (room.players.size >= MAX_PLAYERS) continue;
      if (room.phase !== 'LOBBY' && !room.settings.allowLateJoin) continue;
      if (room.phase === 'GAME_OVER') continue;

      const host =
        Array.from(room.players.values()).find((p) => p.isHost) ?? connectedPlayers[0];

      listings.push({
        code: room.code,
        hostName: host?.nickname ?? 'Host',
        playerCount: connectedPlayers.length,
        maxPlayers: MAX_PLAYERS,
        phase: room.phase,
        packIds: room.settings.packIds,
        language: room.settings.language,
        allowLateJoin: room.settings.allowLateJoin,
      });
    }
    return listings.sort((a, b) => b.playerCount - a.playerCount);
  }

  public findQuickPlayRoom(): PublicRoomListing | null {
    const open = this.getPublicRooms();
    const lobbyFirst = open.find((r) => r.phase === 'LOBBY');
    return lobbyFirst ?? open[0] ?? null;
  }

  public handleCreateRoom(
    ws: WebSocket,
    payload: { nickname?: string; playerToken?: string; settings?: Partial<RoomSettings> }
  ): void {
    this.detachSocket(ws);
    const code = generateRoomCode(this.rooms);
    const playerId = crypto.randomUUID();
    const token = payload.playerToken || crypto.randomUUID();

    const hostPlayer: InternalPlayer = {
      id: playerId,
      token,
      nickname: sanitizeNickname(payload.nickname || ''),
      color: PLAYER_COLORS[0],
      score: 0,
      connected: true,
      isHost: true,
      isLateSpectator: false,
      ws,
      submissions: [],
      stats: emptyStats(),
      disconnectedAt: null,
    };

    const room: InternalRoom = {
      code,
      phase: 'LOBBY',
      settings: defaultSettings(payload.settings),
      players: new Map([[playerId, hostPlayer]]),
      prompts: [],
      currentRound: 0,
      roundEndsAt: null,
      currentLookup: null,
      roundTimer: null,
      hostTransferTimer: null,
      cleanupTimer: null,
      reveal: null,
      createdAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketIndex.set(ws, { roomCode: code, playerId });
    this.sendJson(ws, { type: 'room:joined', playerToken: token, code });
    this.broadcastState(room);
  }

  public handleJoinRoom(
    ws: WebSocket,
    payload: { code?: string; nickname?: string; playerToken?: string }
  ): void {
    const code = (payload.code || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this.sendJson(ws, {
        type: 'error',
        code: 'ROOM_NOT_FOUND',
        message: 'Room not found. Check the 5-character code.',
      });
      return;
    }

    // Check for reconnection by token
    const token = payload.playerToken || '';
    let existingPlayer: InternalPlayer | undefined;
    if (token) {
      existingPlayer = Array.from(room.players.values()).find((p) => p.token === token);
    }

    if (existingPlayer) {
      this.detachSocket(ws);
      if (existingPlayer.ws && existingPlayer.ws !== ws) {
        this.socketIndex.delete(existingPlayer.ws);
      }
      existingPlayer.ws = ws;
      existingPlayer.connected = true;
      existingPlayer.disconnectedAt = null;
      if (payload.nickname && payload.nickname.trim()) {
        existingPlayer.nickname = sanitizeNickname(payload.nickname);
      }
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }
      if (existingPlayer.isHost && room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
      this.socketIndex.set(ws, { roomCode: code, playerId: existingPlayer.id });
      this.sendJson(ws, { type: 'room:joined', playerToken: existingPlayer.token, code });
      this.broadcastState(room);
      return;
    }

    if (room.players.size >= MAX_PLAYERS) {
      this.sendJson(ws, {
        type: 'error',
        code: 'ROOM_FULL',
        message: 'This room is at the maximum of 20 players.',
      });
      return;
    }

    if (room.phase !== 'LOBBY' && !room.settings.allowLateJoin) {
      this.sendJson(ws, {
        type: 'error',
        code: 'LATE_JOIN_DISABLED',
        message: 'This game is already in progress and late join is disabled.',
      });
      return;
    }

    this.detachSocket(ws);
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    const playerId = crypto.randomUUID();
    const newToken = token || crypto.randomUUID();
    const color = PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];

    const newPlayer: InternalPlayer = {
      id: playerId,
      token: newToken,
      nickname: sanitizeNickname(payload.nickname || ''),
      color,
      score: 0,
      connected: true,
      isHost: false,
      isLateSpectator: room.phase === 'REVEAL' || room.phase === 'GAME_OVER',
      ws,
      submissions: [],
      stats: emptyStats(),
      disconnectedAt: null,
    };

    room.players.set(playerId, newPlayer);
    this.assignHostIfNeeded(room);
    this.socketIndex.set(ws, { roomCode: code, playerId });
    this.sendJson(ws, { type: 'room:joined', playerToken: newToken, code });
    this.broadcastState(room);
  }

  public handleUpdateSettings(ws: WebSocket, partial: Partial<RoomSettings>): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    const player = room.players.get(info.playerId);
    if (!player || !player.isHost) return;

    const merged = defaultSettings({ ...room.settings, ...partial });
    room.settings = merged;
    this.broadcastState(room);
  }

  public handleKickPlayer(ws: WebSocket, targetPlayerId: string): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    const host = room.players.get(info.playerId);
    if (!host || !host.isHost) return;
    if (targetPlayerId === host.id) return;

    const target = room.players.get(targetPlayerId);
    if (!target) return;

    if (target.ws) {
      this.socketIndex.delete(target.ws);
      this.sendJson(target.ws, {
        type: 'room:kicked',
        message: 'You were removed from the room by the host.',
      });
    }
    room.players.delete(targetPlayerId);
    this.broadcastState(room);
  }

  public handleStartGame(ws: WebSocket): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    const host = room.players.get(info.playerId);
    if (!host || !host.isHost) return;
    if (room.phase !== 'LOBBY') return;

    room.prompts = selectPromptsForRoom(room.settings.packIds, room.settings.rounds);
    room.currentRound = 0;
    room.reveal = null;

    for (const p of room.players.values()) {
      p.score = 0;
      p.submissions = [];
      p.isLateSpectator = false;
      p.stats = emptyStats();
    }

    this.beginNextRound(room);
  }

  private beginNextRound(room: InternalRoom): void {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }

    room.currentRound += 1;
    if (room.currentRound > room.settings.rounds || room.currentRound > room.prompts.length) {
      room.phase = 'GAME_OVER';
      room.roundEndsAt = null;
      room.currentLookup = null;
      this.broadcastState(room);
      return;
    }

    const prompt = room.prompts[room.currentRound - 1];
    room.currentLookup = buildPromptLookup(prompt);
    room.phase = 'PLAYING';
    room.reveal = null;
    room.roundEndsAt = Date.now() + room.settings.roundDurationSec * 1000;

    for (const p of room.players.values()) {
      p.submissions = [];
      p.isLateSpectator = false;
    }

    this.broadcastState(room);

    room.roundTimer = setTimeout(() => {
      this.finishRound(room);
    }, room.settings.roundDurationSec * 1000 + 250);
  }

  public handleSubmitWord(ws: WebSocket, rawWord: string): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room || room.phase !== 'PLAYING' || !room.currentLookup) return;

    if (room.roundEndsAt && Date.now() > room.roundEndsAt + 750) {
      return;
    }

    const player = room.players.get(info.playerId);
    if (!player) return;

    const trimmed = rawWord.trim();
    if (!trimmed) return;

    const matched = matchAnswer(trimmed, room.currentLookup);
    if (!matched) {
      this.sendJson(ws, {
        type: 'submit:ack',
        ok: false,
        reason: 'invalid',
        input: trimmed,
      });
      return;
    }

    const alreadyHas = player.submissions.some((s) => s.canonical === matched.canonical);
    if (alreadyHas) {
      this.sendJson(ws, {
        type: 'submit:ack',
        ok: false,
        reason: 'duplicate',
        input: matched.canonical,
      });
      return;
    }

    player.submissions.push({
      canonical: matched.canonical,
      displayWord: matched.canonical,
      entry: matched,
      submittedAt: Date.now(),
    });

    this.sendJson(ws, {
      type: 'submit:ack',
      ok: true,
      canonical: matched.canonical,
      displayWord: matched.canonical,
    });
    this.broadcastActivity(room);
  }

  private finishRound(room: InternalRoom): void {
    if (room.phase !== 'PLAYING') return;
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }

    const prompt = room.prompts[room.currentRound - 1];
    if (!prompt) return;

    const grouped = new Map<
      string,
      { entry: AnswerEntry; submitters: InternalPlayer[] }
    >();

    for (const player of room.players.values()) {
      for (const sub of player.submissions) {
        const existing = grouped.get(sub.canonical);
        if (existing) {
          existing.submitters.push(player);
        } else {
          grouped.set(sub.canonical, { entry: sub.entry, submitters: [player] });
        }
      }
    }

    // Determine highest base points among UNIQUE (unsplit) answers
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
    for (const p of room.players.values()) {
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

    // Sort reveal: Apex unique first, then unique high to low, then jinxed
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
    room.roundEndsAt = null;
    room.reveal = {
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      promptId: prompt.id,
      promptTitle: prompt.title,
      packId: prompt.packId,
      answers: revealAnswers,
      playerRoundScores,
      missedGems,
    };

    this.broadcastState(room);
  }

  public handleNextRound(ws: WebSocket): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room || room.phase !== 'REVEAL') return;
    const host = room.players.get(info.playerId);
    if (!host || !host.isHost) return;

    this.beginNextRound(room);
  }

  public handlePlayAgain(ws: WebSocket): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    const host = room.players.get(info.playerId);
    if (!host || !host.isHost) return;

    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }

    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.roundEndsAt = null;
    room.currentLookup = null;
    room.reveal = null;

    for (const p of room.players.values()) {
      p.score = 0;
      p.submissions = [];
      p.isLateSpectator = false;
      p.stats = emptyStats();
    }

    this.broadcastState(room);
  }

  public handleLeaveRoom(ws: WebSocket): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    this.socketIndex.delete(ws);

    const room = this.rooms.get(info.roomCode);
    if (!room) return;

    const leaving = room.players.get(info.playerId);
    if (!leaving) return;

    room.players.delete(info.playerId);

    if (room.players.size === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(room.code);
      return;
    }

    if (leaving.isHost) {
      this.assignHostIfNeeded(room);
    }
    this.scheduleEmptyRoomCleanup(room);
    this.broadcastState(room);
  }

  public detachSocket(ws: WebSocket): void {
    const info = this.socketIndex.get(ws);
    if (!info) return;
    this.socketIndex.delete(ws);

    const room = this.rooms.get(info.roomCode);
    if (!room) return;
    const player = room.players.get(info.playerId);
    if (!player) return;

    if (player.ws === ws) {
      player.ws = null;
      player.connected = false;
      player.disconnectedAt = Date.now();
    }

    if (player.isHost) {
      if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = setTimeout(() => {
        if (!player.connected) {
          this.assignHostIfNeeded(room);
          this.broadcastState(room);
        }
      }, 15000);
    }

    this.scheduleEmptyRoomCleanup(room);
    this.broadcastState(room);
  }
}
