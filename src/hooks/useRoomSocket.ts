import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomSettings, RoomStateSnapshot } from '../../shared/types.ts';

export interface SubmitFeedback {
  id: number;
  ok: boolean;
  reason?: 'invalid' | 'duplicate';
  word: string;
}

interface UseRoomSocketResult {
  connected: boolean;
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
const ACTIVE_ROOM_KEY = 'oddsplit_active_room';

function getOrCreateToken(): string {
  try {
    let tok = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    if (!tok) {
      tok = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    }
    sessionStorage.setItem(TOKEN_KEY, tok);
    localStorage.setItem(TOKEN_KEY, tok);
    return tok;
  } catch {
    return `${Date.now()}-${Math.random()}`;
  }
}

export function useRoomSocket(): UseRoomSocketResult {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokenRef = useRef<string>(getOrCreateToken());
  const pendingActionRef = useRef<(() => void) | null>(null);
  const shouldAutoRejoinRef = useRef<boolean>(false);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomStateSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<SubmitFeedback | null>(null);

  const sendRaw = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const connectSocket = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      if (pendingActionRef.current) {
        const fn = pendingActionRef.current;
        pendingActionRef.current = null;
        fn();
      } else if (shouldAutoRejoinRef.current) {
        try {
          const savedCode = sessionStorage.getItem(ACTIVE_ROOM_KEY);
          const savedNick = localStorage.getItem('oddsplit_nickname') || 'Player';
          if (savedCode) {
            ws.send(
              JSON.stringify({
                type: 'room:join',
                code: savedCode,
                nickname: savedNick,
                playerToken: tokenRef.current,
              })
            );
          }
        } catch {
          // ignore
        }
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          snapshot?: RoomStateSnapshot;
          counts?: Record<string, number>;
          code?: string;
          playerToken?: string;
          ok?: boolean;
          reason?: 'invalid' | 'duplicate';
          canonical?: string;
          displayWord?: string;
          input?: string;
          message?: string;
          now?: number;
        };

        if (msg.type === 'room:joined' && msg.code) {
          shouldAutoRejoinRef.current = true;
          try {
            sessionStorage.setItem(ACTIVE_ROOM_KEY, msg.code);
            if (msg.playerToken) {
              tokenRef.current = msg.playerToken;
              sessionStorage.setItem(TOKEN_KEY, msg.playerToken);
            }
          } catch {
            // ignore
          }
        } else if (msg.type === 'room:state' && msg.snapshot) {
          const offset = msg.snapshot.serverNow - Date.now();
          setClockOffsetMs(offset);
          setRoom(msg.snapshot);
          setErrorMsg(null);
        } else if (msg.type === 'room:activity' && msg.counts) {
          const counts = msg.counts;
          setRoom((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              players: prev.players.map((p) => ({
                ...p,
                submittedCount: counts[p.id] ?? p.submittedCount,
              })),
            };
          });
        } else if (msg.type === 'submit:ack') {
          const wordLabel = msg.displayWord || msg.input || '';
          setLastFeedback({
            id: Date.now() + Math.random(),
            ok: Boolean(msg.ok),
            reason: msg.reason,
            word: wordLabel,
          });
          if (msg.ok && msg.canonical && msg.displayWord) {
            setRoom((prev) => {
              if (!prev) return prev;
              const exists = prev.mySubmissions.some((s) => s.canonical === msg.canonical);
              if (exists) return prev;
              return {
                ...prev,
                mySubmissions: [
                  { canonical: msg.canonical!, displayWord: msg.displayWord! },
                  ...prev.mySubmissions,
                ],
              };
            });
          }
        } else if (msg.type === 'room:kicked') {
          shouldAutoRejoinRef.current = false;
          try {
            sessionStorage.removeItem(ACTIVE_ROOM_KEY);
          } catch {
            // ignore
          }
          setRoom(null);
          setErrorMsg(msg.message || 'Removed from room.');
        } else if (msg.type === 'error') {
          setErrorMsg(msg.message || 'Connection error.');
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      setConnected(false);
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      if (shouldAutoRejoinRef.current) {
        reconnectTimerRef.current = setTimeout(() => {
          connectSocket();
        }, 1200);
      }
    };
  }, []);

  useEffect(() => {
    // Check if player had an active room in this tab session (for accidental refresh reconnect)
    try {
      const activeCode = sessionStorage.getItem(ACTIVE_ROOM_KEY);
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (activeCode && (!urlRoom || urlRoom.toUpperCase() === activeCode.toUpperCase())) {
        shouldAutoRejoinRef.current = true;
      }
    } catch {
      // ignore
    }

    connectSocket();

    const pingInterval = setInterval(() => {
      sendRaw({ type: 'ping' });
    }, 20000);

    return () => {
      clearInterval(pingInterval);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [connectSocket, sendRaw]);

  const dispatchOrQueue = useCallback(
    (action: () => void) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        action();
      } else {
        pendingActionRef.current = action;
        connectSocket();
      }
    },
    [connectSocket]
  );

  const createRoom = useCallback(
    (nickname: string, settings?: Partial<RoomSettings>) => {
      setErrorMsg(null);
      dispatchOrQueue(() => {
        sendRaw({
          type: 'room:create',
          nickname,
          playerToken: tokenRef.current,
          settings,
        });
      });
    },
    [dispatchOrQueue, sendRaw]
  );

  const joinRoom = useCallback(
    (code: string, nickname: string) => {
      setErrorMsg(null);
      dispatchOrQueue(() => {
        sendRaw({
          type: 'room:join',
          code: code.trim().toUpperCase(),
          nickname,
          playerToken: tokenRef.current,
        });
      });
    },
    [dispatchOrQueue, sendRaw]
  );

  const updateSettings = useCallback(
    (settings: Partial<RoomSettings>) => {
      sendRaw({ type: 'room:update_settings', settings });
    },
    [sendRaw]
  );

  const kickPlayer = useCallback(
    (targetPlayerId: string) => {
      sendRaw({ type: 'room:kick', targetPlayerId });
    },
    [sendRaw]
  );

  const startGame = useCallback(() => {
    sendRaw({ type: 'room:start' });
  }, [sendRaw]);

  const submitWord = useCallback(
    (word: string) => {
      sendRaw({ type: 'round:submit', word });
    },
    [sendRaw]
  );

  const nextRound = useCallback(() => {
    sendRaw({ type: 'room:next_round' });
  }, [sendRaw]);

  const playAgain = useCallback(() => {
    sendRaw({ type: 'room:play_again' });
  }, [sendRaw]);

  const leaveRoom = useCallback(() => {
    shouldAutoRejoinRef.current = false;
    try {
      sessionStorage.removeItem(ACTIVE_ROOM_KEY);
    } catch {
      // ignore
    }
    sendRaw({ type: 'room:leave' });
    setRoom(null);
  }, [sendRaw]);

  const clearError = useCallback(() => setErrorMsg(null), []);

  return {
    connected,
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
