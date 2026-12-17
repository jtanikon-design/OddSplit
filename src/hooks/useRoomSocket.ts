import {
  createClient,
  type PubSubClient,
  type RealtimeChannel,
  type TokenRequest,
} from '@ably/pubsub-device';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomSettings, RoomStateSnapshot } from '../../shared/types.ts';
import { apiUrl, parseJsonResponse } from '../lib/endpoints.ts';

export interface SubmitFeedback {
  id: number;
  ok: boolean;
  reason?: 'invalid' | 'duplicate';
  word: string;
}

export interface UseRoomSocketResult {
  connected: boolean;
  joining: boolean;
  room: RoomStateSnapshot | null;
  errorMsg: string | null;
  clearError: () => void;
  clockOffsetMs: number;
  lastFeedback: SubmitFeedback | null;
  createRoom: (nickname: string, settings?: Partial<RoomSettings>) => void;
  joinRoom: (code: string, nickname: string) => void;
  updateSettings: (settings: Partial<RoomSettings>) => void;
  kickPlayer: (targetPlayerId: string) => void;
  startGame: () => void;
  submitWord: (word: string) => void;
  nextRound: () => void;
  playAgain: () => void;
  leaveRoom: () => void;
}

const TOKEN_KEY = 'oddsplit_player_token';
const CLIENT_ID_KEY = 'oddsplit_client_id';
const ACTIVE_ROOM_KEY = 'oddsplit_active_room';
const RECENT_PROMPTS_KEY = 'oddsplit_recent_prompts';
const MAX_RECENT_PROMPTS = 35;

function readRecentPromptIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_PROMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

function recordRecentPromptId(promptId: string | undefined): void {
  if (!promptId) return;
  try {
    const existing = readRecentPromptIds().filter((id) => id !== promptId);
    existing.push(promptId);
    const trimmed = existing.slice(-MAX_RECENT_PROMPTS);
    localStorage.setItem(RECENT_PROMPTS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

function isValidClientId(value: string | null): value is string {
  return Boolean(value && /^[a-zA-Z0-9_-]{8,64}$/.test(value));
}

function getOrCreateClientId(): string {
  try {
    const existing =
      localStorage.getItem(CLIENT_ID_KEY) || sessionStorage.getItem(CLIENT_ID_KEY);
    if (isValidClientId(existing)) {
      localStorage.setItem(CLIENT_ID_KEY, existing);
      sessionStorage.setItem(CLIENT_ID_KEY, existing);
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `p_${crypto.randomUUID()}`
        : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    sessionStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

function getOrCreateToken(): string {
  try {
    let tok = sessionStorage.getItem(TOKEN_KEY);
    if (!tok) {
      tok = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    }
    sessionStorage.setItem(TOKEN_KEY, tok);
    return tok;
  } catch {
    return `${Date.now()}-${Math.random()}`;
  }
}

async function postJson<T>(
  path: string,
  payload: Record<string, unknown>,
  keepalive = false
): Promise<{
  ok: boolean;
  status: number;
  data: (T & { error?: string; code?: string }) | null;
  sentAt: number;
  receivedAt: number;
}> {
  const sentAt = Date.now();
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive,
  });
  const receivedAt = Date.now();
  const data = await parseJsonResponse<T & { error?: string; code?: string }>(res);
  return { ok: res.ok, status: res.status, data, sentAt, receivedAt };
}

function snapshotsHaveSameState(
  prev: RoomStateSnapshot,
  incoming: RoomStateSnapshot
): boolean {
  if (
    prev.phase !== incoming.phase ||
    prev.currentRound !== incoming.currentRound ||
    prev.roundId !== incoming.roundId ||
    prev.roundEndsAt !== incoming.roundEndsAt
  ) {
    return false;
  }
  if (prev.players.length !== incoming.players.length) return false;
  for (let i = 0; i < prev.players.length; i++) {
    const a = prev.players[i];
    const b = incoming.players[i];
    if (
      a.id !== b.id ||
      a.isHost !== b.isHost ||
      a.connected !== b.connected ||
      a.score !== b.score ||
      a.submittedCount !== b.submittedCount
    ) {
      return false;
    }
  }
  const prevSubs = prev.mySubmissions;
  const nextSubs = incoming.mySubmissions;
  if (nextSubs.length > 0) {
    if (prevSubs.length !== nextSubs.length) return false;
    for (let i = 0; i < nextSubs.length; i++) {
      if (prevSubs[i]?.canonical !== nextSubs[i]?.canonical) return false;
    }
  }
  return true;
}

function shouldIgnoreSnapshotTransition(
  prev: RoomStateSnapshot | null,
  incoming: RoomStateSnapshot,
  source: 'http' | 'ably'
): boolean {
  if (!prev || prev.code !== incoming.code) return false;

  const prevVer = typeof prev.stateVersion === 'number' ? prev.stateVersion : 0;
  const nextVer = typeof incoming.stateVersion === 'number' ? incoming.stateVersion : 0;

  if (prevVer > 0 && nextVer > 0) {
    if (nextVer < prevVer) return true;
    if (nextVer === prevVer) {
      if (source === 'ably') return true;
      return snapshotsHaveSameState(prev, incoming);
    }
    return false;
  }

  if (incoming.phase === 'LOBBY' && incoming.currentRound === 0) {
    return prev.phase !== 'LOBBY';
  }
  if (incoming.currentRound < prev.currentRound) return true;
  if (incoming.currentRound === prev.currentRound) {
    if (prev.phase === 'REVEAL' && incoming.phase === 'PLAYING') return true;
    if (prev.phase === 'GAME_OVER' && incoming.phase !== 'GAME_OVER') return true;
  }
  return false;
}

export function useRoomSocket(): UseRoomSocketResult {
  const ablyRef = useRef<PubSubClient | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const connectedRoomRef = useRef<string | null>(null);
  const hasConnectedOnceRef = useRef<boolean>(false);

  const clientIdRef = useRef<string>(getOrCreateClientId());
  const tokenRef = useRef<string>(getOrCreateToken());
  const myPlayerIdRef = useRef<string>('');
  const mySubmissionsRef = useRef<{ canonical: string; displayWord: string }[]>([]);
  const currentRoundRef = useRef<number>(0);
  const currentRoundIdRef = useRef<string | null>(null);
  const roomRef = useRef<RoomStateSnapshot | null>(null);
  const hostTransferCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAuthErrorRef = useRef<string | null>(null);
  const resyncInFlightRef = useRef<Promise<void> | null>(null);
  const startInFlightRef = useRef<boolean>(false);
  const nextRoundInFlightRef = useRef<boolean>(false);
  const playAgainInFlightRef = useRef<boolean>(false);
  const clockSyncRef = useRef<{
    hasHttpSample: boolean;
    bestRttMs: number;
    offsetMs: number;
  }>({
    hasHttpSample: false,
    bestRttMs: Number.POSITIVE_INFINITY,
    offsetMs: 0,
  });
  const initialTokenRequestRef = useRef<{
    code: string;
    playerId: string;
    tokenRequest: TokenRequest;
  } | null>(null);

  const [connected, setConnected] = useState(false);
  const [joining, setJoining] = useState(false);
  const [room, setRoom] = useState<RoomStateSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<SubmitFeedback | null>(null);

  const applySnapshot = useCallback(
    (
      incoming: RoomStateSnapshot,
      source: 'http' | 'ably',
      httpTiming?: { sentAt: number; receivedAt: number }
    ) => {
      if (httpTiming) {
        const rtt = Math.max(0, httpTiming.receivedAt - httpTiming.sentAt);
        const midpointClientTime = httpTiming.sentAt + rtt / 2;
        const sampleOffset = Math.round(incoming.serverNow - midpointClientTime);
        const sync = clockSyncRef.current;

        if (
          !sync.hasHttpSample ||
          rtt <= sync.bestRttMs ||
          Math.abs(sampleOffset - sync.offsetMs) > 2500
        ) {
          sync.bestRttMs = Math.min(sync.bestRttMs, rtt);
          sync.offsetMs = sampleOffset;
          sync.hasHttpSample = true;
          setClockOffsetMs(sync.offsetMs);
        } else if (rtt <= Math.max(sync.bestRttMs * 1.4, 250)) {
          sync.offsetMs = Math.round(sync.offsetMs * 0.6 + sampleOffset * 0.4);
          sync.hasHttpSample = true;
          setClockOffsetMs(sync.offsetMs);
        }
      } else if (!clockSyncRef.current.hasHttpSample) {
        const roughOffset = Math.round(incoming.serverNow - Date.now());
        clockSyncRef.current.offsetMs = roughOffset;
        setClockOffsetMs(roughOffset);
      }

      if (shouldIgnoreSnapshotTransition(roomRef.current, incoming, source)) {
        return;
      }

      if (incoming.myPlayerId) {
        myPlayerIdRef.current = incoming.myPlayerId;
      }

      const roundChanged =
        incoming.currentRound !== currentRoundRef.current ||
        incoming.roundId !== currentRoundIdRef.current;

      if (source === 'http') {
        mySubmissionsRef.current = incoming.mySubmissions ?? [];
      } else {
        if (incoming.phase === 'LOBBY' || roundChanged) {
          mySubmissionsRef.current = incoming.mySubmissions?.length
            ? incoming.mySubmissions
            : [];
        }
      }

      currentRoundRef.current = incoming.currentRound;
      currentRoundIdRef.current = incoming.roundId ?? null;

      const merged: RoomStateSnapshot = {
        ...incoming,
        myPlayerId: myPlayerIdRef.current,
        mySubmissions: mySubmissionsRef.current,
      };
      if (merged.phase === 'PLAYING' || merged.phase === 'REVEAL') {
        recordRecentPromptId(merged.currentPrompt?.id ?? merged.reveal?.promptId);
      }
      roomRef.current = merged;
      setRoom(merged);
      setErrorMsg(null);
    },
    []
  );

  const disconnectAbly = useCallback(() => {
    if (hostTransferCheckTimerRef.current) {
      clearTimeout(hostTransferCheckTimerRef.current);
      hostTransferCheckTimerRef.current = null;
    }
    connectedRoomRef.current = null;
    hasConnectedOnceRef.current = false;

    const chan = channelRef.current;
    channelRef.current = null;
    if (chan) {
      try {
        void chan.presence.leave().catch(() => {});
        chan.unsubscribe();
        chan.presence.unsubscribe();
      } catch {
        // ignore
      }
    }

    const client = ablyRef.current;
    ablyRef.current = null;
    if (client) {
      try {
        client.close();
      } catch {
        // ignore
      }
    }
    setConnected(false);
  }, []);

  const resyncRoomState = useCallback(
    async (code: string) => {
      if (resyncInFlightRef.current) {
        return resyncInFlightRef.current;
      }
      const promise = (async () => {
        try {
          const { ok, data, sentAt, receivedAt } = await postJson<{
            snapshot?: RoomStateSnapshot;
          }>('/api/rooms/state', {
            code,
            playerToken: tokenRef.current,
          });
          if (ok && data?.snapshot) {
            applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          }
        } catch {
          // ignore transient resync errors
        } finally {
          resyncInFlightRef.current = null;
        }
      })();
      resyncInFlightRef.current = promise;
      return promise;
    },
    [applySnapshot]
  );

  const connectAblyForRoom = useCallback(
    (
      code: string,
      playerId: string,
      nickname: string,
      preSignedTokenRequest?: TokenRequest,
      needsInitialCatchup = false
    ) => {
      const normalized = code.trim().toUpperCase();
      if (connectedRoomRef.current === normalized && ablyRef.current) {
        return;
      }

      disconnectAbly();
      connectedRoomRef.current = normalized;
      hasConnectedOnceRef.current = false;

      const effectiveClientId = (playerId || clientIdRef.current).trim();
      initialTokenRequestRef.current = preSignedTokenRequest
        ? { code: normalized, playerId: effectiveClientId, tokenRequest: preSignedTokenRequest }
        : null;

      const realtime = createClient({
        clientId: effectiveClientId,
        autoConnect: true,
        authCallback: (_tokenParams, callback) => {
          const cached = initialTokenRequestRef.current;
          if (
            cached &&
            cached.code === normalized &&
            cached.playerId === effectiveClientId
          ) {
            initialTokenRequestRef.current = null;
            lastAuthErrorRef.current = null;
            callback(null, cached.tokenRequest);
            return;
          }

          void (async () => {
            try {
              const res = await fetch(apiUrl('/api/realtime/auth'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  code: normalized,
                  playerToken: tokenRef.current,
                }),
              });
              const data = await parseJsonResponse<
                TokenRequest & { error?: string; code?: string }
              >(res);
              if (!res.ok || !data) {
                const msg =
                  data?.error || 'Unable to authenticate real-time room connection.';
                lastAuthErrorRef.current = msg;
                callback(msg, null);
                return;
              }
              lastAuthErrorRef.current = null;
              callback(null, data);
            } catch (err) {
              const msg =
                err instanceof Error ? err.message : 'Realtime authentication error.';
              lastAuthErrorRef.current = msg;
              callback(msg, null);
            }
          })();
        },
      });

      ablyRef.current = realtime;
      const channel = realtime.channels.get(`room:${normalized}`);
      channelRef.current = channel;

      let attachedOnce = false;
      let pendingInitialCatchup = needsInitialCatchup;

      channel.on('attached', (stateChange) => {
        if (ablyRef.current !== realtime) return;
        if (pendingInitialCatchup) {
          pendingInitialCatchup = false;
          attachedOnce = true;
          void resyncRoomState(normalized);
          return;
        }
        if (attachedOnce && !stateChange.resumed) {
          void resyncRoomState(normalized);
        }
        attachedOnce = true;
      });

      realtime.connection.on('connected', () => {
        if (ablyRef.current !== realtime) return;
        lastAuthErrorRef.current = null;
        setConnected(true);
        void channel.presence.enter({ nickname }).catch(() => {});

        if (hasConnectedOnceRef.current && channel.state === 'attached') {
          void resyncRoomState(normalized);
        }
        hasConnectedOnceRef.current = true;
      });

      realtime.connection.on(['disconnected', 'suspended', 'closed'], () => {
        if (ablyRef.current !== realtime) return;
        setConnected(false);
        if (lastAuthErrorRef.current) {
          setErrorMsg(lastAuthErrorRef.current);
        }
      });

      realtime.connection.on('failed', (stateChange) => {
        if (ablyRef.current !== realtime) return;
        setConnected(false);
        const reason = lastAuthErrorRef.current || stateChange.reason?.message;
        if (reason) {
          setErrorMsg(reason);
        }
      });

      void channel.subscribe('room:state', (msg) => {
        if (ablyRef.current !== realtime || !msg.data) return;
        pendingInitialCatchup = false;
        applySnapshot(msg.data as RoomStateSnapshot, 'ably');
      });

      void channel.subscribe('room:activity', (msg) => {
        if (ablyRef.current !== realtime || !msg.data) return;
        const payload = msg.data as {
          roundNumber?: number;
          counts?: Record<string, number>;
        };
        if (
          typeof payload.roundNumber === 'number' &&
          payload.roundNumber !== currentRoundRef.current
        ) {
          return;
        }
        const counts = payload.counts;
        if (!counts) return;

        setRoom((prev) => {
          if (!prev) return prev;
          const next: RoomStateSnapshot = {
            ...prev,
            players: prev.players.map((p) => ({
              ...p,
              submittedCount: counts[p.id] ?? p.submittedCount,
            })),
          };
          roomRef.current = next;
          return next;
        });
      });

      void channel.subscribe('room:kicked', (msg) => {
        if (ablyRef.current !== realtime || !msg.data) return;
        const payload = msg.data as { targetPlayerId?: string; message?: string };
        if (payload.targetPlayerId && payload.targetPlayerId !== myPlayerIdRef.current) {
          return;
        }
        try {
          sessionStorage.removeItem(ACTIVE_ROOM_KEY);
        } catch {
          // ignore
        }
        myPlayerIdRef.current = '';
        mySubmissionsRef.current = [];
        roomRef.current = null;
        disconnectAbly();
        setRoom(null);
        setErrorMsg(payload.message || 'Removed from room.');
      });

      void channel.presence.subscribe('leave', (member) => {
        if (ablyRef.current !== realtime) return;
        const current = roomRef.current;
        const host = current?.players.find((p) => p.isHost);
        if (host && member.clientId === host.id) {
          if (hostTransferCheckTimerRef.current) {
            clearTimeout(hostTransferCheckTimerRef.current);
          }
          hostTransferCheckTimerRef.current = setTimeout(() => {
            void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/heartbeat', {
              code: normalized,
              playerToken: tokenRef.current,
              syncPresence: true,
            }).catch(() => {});
          }, 31000);
        }
      });

      void channel.presence.subscribe('enter', (member) => {
        if (ablyRef.current !== realtime) return;
        const current = roomRef.current;
        const host = current?.players.find((p) => p.isHost);
        if (host && member.clientId === host.id && hostTransferCheckTimerRef.current) {
          clearTimeout(hostTransferCheckTimerRef.current);
          hostTransferCheckTimerRef.current = null;
        }
      });
    },
    [applySnapshot, disconnectAbly, resyncRoomState]
  );

  const createRoom = useCallback(
    (nickname: string, settings?: Partial<RoomSettings>) => {
      setErrorMsg(null);
      setJoining(true);
      void (async () => {
        try {
          const { ok, data, sentAt, receivedAt } = await postJson<{
            code?: string;
            playerToken?: string;
            myPlayerId?: string;
            ablyTokenRequest?: TokenRequest;
            snapshot?: RoomStateSnapshot;
          }>('/api/rooms/create', {
            nickname,
            playerToken: tokenRef.current,
            clientId: clientIdRef.current,
            settings,
          });

          if (!ok || !data?.snapshot || !data.code) {
            setErrorMsg(data?.error || 'Unable to create room. Please try again.');
            return;
          }

          if (data.playerToken) {
            tokenRef.current = data.playerToken;
            try {
              sessionStorage.setItem(TOKEN_KEY, data.playerToken);
            } catch {
              // ignore
            }
          }
          try {
            sessionStorage.setItem(ACTIVE_ROOM_KEY, data.code);
          } catch {
            // ignore
          }

          const resolvedPlayerId =
            data.myPlayerId || data.snapshot.myPlayerId || clientIdRef.current;
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          connectAblyForRoom(
            data.code,
            resolvedPlayerId,
            nickname,
            data.ablyTokenRequest,
            false
          );
        } catch {
          setErrorMsg('Network error creating room. Check your connection.');
        } finally {
          setJoining(false);
        }
      })();
    },
    [applySnapshot, connectAblyForRoom]
  );

  const joinRoom = useCallback(
    (code: string, nickname: string) => {
      setErrorMsg(null);
      setJoining(true);
      const cleanCode = code.trim().toUpperCase();
      void (async () => {
        try {
          const { ok, data, sentAt, receivedAt } = await postJson<{
            code?: string;
            playerToken?: string;
            myPlayerId?: string;
            ablyTokenRequest?: TokenRequest;
            snapshot?: RoomStateSnapshot;
          }>('/api/rooms/join', {
            code: cleanCode,
            nickname,
            playerToken: tokenRef.current,
            clientId: clientIdRef.current,
          });

          if (!ok || !data?.snapshot || !data.code) {
            if (data?.code === 'ROOM_NOT_FOUND') {
              try {
                sessionStorage.removeItem(ACTIVE_ROOM_KEY);
              } catch {
                // ignore
              }
            }
            setErrorMsg(data?.error || 'Unable to join room.');
            return;
          }

          if (data.playerToken) {
            tokenRef.current = data.playerToken;
            try {
              sessionStorage.setItem(TOKEN_KEY, data.playerToken);
            } catch {
              // ignore
            }
          }
          try {
            sessionStorage.setItem(ACTIVE_ROOM_KEY, data.code);
          } catch {
            // ignore
          }

          const resolvedPlayerId =
            data.myPlayerId || data.snapshot.myPlayerId || clientIdRef.current;
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          connectAblyForRoom(
            data.code,
            resolvedPlayerId,
            nickname,
            data.ablyTokenRequest,
            true
          );
        } catch {
          setErrorMsg('Network error joining room. Check your connection.');
        } finally {
          setJoining(false);
        }
      })();
    },
    [applySnapshot, connectAblyForRoom]
  );

  // Auto-rejoin active room after accidental browser refresh
  useEffect(() => {
    try {
      const activeCode = sessionStorage.getItem(ACTIVE_ROOM_KEY);
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (activeCode && (!urlRoom || urlRoom.toUpperCase() === activeCode.toUpperCase())) {
        const savedNick = localStorage.getItem('oddsplit_nickname') || 'Player';
        joinRoom(activeCode, savedNick);
      }
    } catch {
      // ignore
    }

    const handlePageHide = () => {
      const chan = channelRef.current;
      if (chan) {
        try {
          void chan.presence.leave().catch(() => {});
        } catch {
          // ignore
        }
      }
      const client = ablyRef.current;
      if (client) {
        try {
          client.close();
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      disconnectAbly();
    };
  }, [disconnectAbly, joinRoom]);

  // Periodic room heartbeat & presence sync while inside a room
  useEffect(() => {
    if (!room?.code) return;
    const code = room.code;
    const interval = setInterval(() => {
      void postJson<{ snapshot?: RoomStateSnapshot; updated?: boolean }>(
        '/api/rooms/heartbeat',
        {
          code,
          playerToken: tokenRef.current,
          syncPresence: true,
        }
      )
        .then(({ ok, data, sentAt, receivedAt }) => {
          if (ok && data?.snapshot) {
            applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          }
        })
        .catch(() => {});
    }, 18000);

    return () => clearInterval(interval);
  }, [room?.code, applySnapshot]);

  const isCurrentUserHost = Boolean(
    room?.players.find((p) => p.id === room.myPlayerId)?.isHost
  );

  // Server-authoritative round end finalizer (host primary + non-host backup)
  useEffect(() => {
    if (!room || room.phase !== 'PLAYING' || !room.roundEndsAt) return;
    const code = room.code;
    const roundNumber = room.currentRound;
    const msUntilEnd = room.roundEndsAt - (Date.now() + clockOffsetMs);
    const delay = isCurrentUserHost
      ? Math.max(60, msUntilEnd + 160)
      : Math.max(150, msUntilEnd + 950);

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerFinalize = async () => {
      if (cancelled) return;
      try {
        const { ok, status, data, sentAt, receivedAt } = await postJson<{
          finalized?: boolean;
          alreadyFinalized?: boolean;
          pending?: boolean;
          snapshot?: RoomStateSnapshot;
        }>('/api/rooms/finalize', {
          code,
          playerToken: tokenRef.current,
          roundNumber,
        });
        if (cancelled) return;
        if (!ok && status === 409 && data?.code === 'ROUND_NOT_ENDED') {
          retryTimer = setTimeout(() => {
            void triggerFinalize();
          }, 300);
          return;
        }
        if (ok && data?.pending) {
          retryTimer = setTimeout(() => {
            void triggerFinalize();
          }, 350);
          return;
        }
        if (ok && data?.snapshot && data.snapshot.phase !== 'PLAYING') {
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
        }
      } catch {
        if (!cancelled) {
          retryTimer = setTimeout(() => {
            void triggerFinalize();
          }, 600);
        }
      }
    };

    const timer = setTimeout(() => {
      void triggerFinalize();
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [
    room?.code,
    room?.phase,
    room?.currentRound,
    room?.roundEndsAt,
    isCurrentUserHost,
    clockOffsetMs,
    applySnapshot,
  ]);

  const updateSettings = useCallback(
    (settings: Partial<RoomSettings>) => {
      const code = roomRef.current?.code;
      if (!code) return;
      void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/settings', {
        code,
        playerToken: tokenRef.current,
        settings,
      })
        .then(({ ok, data, sentAt, receivedAt }) => {
          if (ok && data?.snapshot) {
            applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          } else if (data?.error) {
            setErrorMsg(data.error);
          }
        })
        .catch(() => setErrorMsg('Failed to update room settings.'));
    },
    [applySnapshot]
  );

  const kickPlayer = useCallback(
    (targetPlayerId: string) => {
      const code = roomRef.current?.code;
      if (!code) return;
      void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/kick', {
        code,
        playerToken: tokenRef.current,
        targetPlayerId,
      })
        .then(({ ok, data, sentAt, receivedAt }) => {
          if (ok && data?.snapshot) {
            applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
          } else if (data?.error) {
            setErrorMsg(data.error);
          }
        })
        .catch(() => setErrorMsg('Failed to remove player.'));
    },
    [applySnapshot]
  );

  const startGame = useCallback(() => {
    const code = roomRef.current?.code;
    if (!code || startInFlightRef.current) return;
    startInFlightRef.current = true;
    void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/start', {
      code,
      playerToken: tokenRef.current,
      recentPromptIds: readRecentPromptIds(),
    })
      .then(({ ok, data, sentAt, receivedAt }) => {
        if (ok && data?.snapshot) {
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
        } else if (data?.error) {
          setErrorMsg(data.error);
        }
      })
      .catch(() => setErrorMsg('Failed to start game.'))
      .finally(() => {
        startInFlightRef.current = false;
      });
  }, [applySnapshot]);

  const submitWord = useCallback((word: string) => {
    const code = roomRef.current?.code;
    if (!code) return;
    void postJson<{
      ok: boolean;
      reason?: 'invalid' | 'duplicate' | 'round_ended';
      canonical?: string;
      displayWord?: string;
      input?: string;
      mySubmissions?: { canonical: string; displayWord: string }[];
    }>('/api/rooms/submit', {
      code,
      playerToken: tokenRef.current,
      word,
    })
      .then(({ ok, data }) => {
        if (!ok) {
          if (data?.error) setErrorMsg(data.error);
          return;
        }
        if (!data) return;
        if (data.reason === 'round_ended') return;

        const wordLabel = data.displayWord || data.input || word.trim();
        setLastFeedback({
          id: Date.now() + Math.random(),
          ok: Boolean(data.ok),
          reason: data.reason,
          word: wordLabel,
        });

        if (data.ok && data.canonical && data.displayWord) {
          const nextList = data.mySubmissions ?? [
            { canonical: data.canonical, displayWord: data.displayWord },
            ...mySubmissionsRef.current.filter((s) => s.canonical !== data.canonical),
          ];
          mySubmissionsRef.current = nextList;
          setRoom((prev) => {
            if (!prev) return prev;
            const next: RoomStateSnapshot = {
              ...prev,
              mySubmissions: nextList,
            };
            roomRef.current = next;
            return next;
          });
        }
      })
      .catch(() => {
        // Ignore transient network errors on rapid word submit
      });
  }, []);

  const nextRound = useCallback(() => {
    const code = roomRef.current?.code;
    if (!code || nextRoundInFlightRef.current) return;
    nextRoundInFlightRef.current = true;
    void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/next-round', {
      code,
      playerToken: tokenRef.current,
    })
      .then(({ ok, data, sentAt, receivedAt }) => {
        if (ok && data?.snapshot) {
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
        } else if (data?.error) {
          setErrorMsg(data.error);
        }
      })
      .catch(() => setErrorMsg('Failed to advance round.'))
      .finally(() => {
        nextRoundInFlightRef.current = false;
      });
  }, [applySnapshot]);

  const playAgain = useCallback(() => {
    const code = roomRef.current?.code;
    if (!code || playAgainInFlightRef.current) return;
    playAgainInFlightRef.current = true;
    void postJson<{ snapshot?: RoomStateSnapshot }>('/api/rooms/play-again', {
      code,
      playerToken: tokenRef.current,
    })
      .then(({ ok, data, sentAt, receivedAt }) => {
        if (ok && data?.snapshot) {
          applySnapshot(data.snapshot, 'http', { sentAt, receivedAt });
        } else if (data?.error) {
          setErrorMsg(data.error);
        }
      })
      .catch(() => setErrorMsg('Failed to reset lobby.'))
      .finally(() => {
        playAgainInFlightRef.current = false;
      });
  }, [applySnapshot]);

  const leaveRoom = useCallback(() => {
    const code = roomRef.current?.code;
    try {
      sessionStorage.removeItem(ACTIVE_ROOM_KEY);
    } catch {
      // ignore
    }
    myPlayerIdRef.current = '';
    mySubmissionsRef.current = [];
    currentRoundRef.current = 0;
    currentRoundIdRef.current = null;
    roomRef.current = null;
    disconnectAbly();
    setRoom(null);

    if (code) {
      void postJson(
        '/api/rooms/leave',
        { code, playerToken: tokenRef.current },
        true
      ).catch(() => {});
    }
  }, [disconnectAbly]);

  const clearError = useCallback(() => setErrorMsg(null), []);

  return {
    connected,
    joining,
    room,
    errorMsg,
    clearError,
    clockOffsetMs,
    lastFeedback,
    createRoom,
    joinRoom,
    updateSettings,
    kickPlayer,
    startGame,
    submitWord,
    nextRound,
    playAgain,
    leaveRoom,
  };
}
