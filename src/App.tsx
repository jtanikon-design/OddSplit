import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../shared/types.ts';
import { HomeView } from './components/HomeView.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { TopBar } from './components/TopBar.tsx';
import type { MochiCompanionProps } from './components/mochi/MochiMascot.tsx';

const AudioSettingsModal = lazy(() =>
  import('./components/AudioSettingsModal.tsx').then((m) => ({
    default: m.AudioSettingsModal,
  }))
);
const DailyChallengeView = lazy(() =>
  import('./components/DailyChallengeView.tsx').then((m) => ({
    default: m.DailyChallengeView,
  }))
);
const GameOverView = lazy(() =>
  import('./components/GameOverView.tsx').then((m) => ({ default: m.GameOverView }))
);
const GamePlayView = lazy(() =>
  import('./components/GamePlayView.tsx').then((m) => ({ default: m.GamePlayView }))
);
const RevealView = lazy(() =>
  import('./components/RevealView.tsx').then((m) => ({ default: m.RevealView }))
);
import { useRoomSocket } from './hooks/useRoomSocket.ts';
import {
  mochiDialogue,
  type MochiDialoguePayload,
  type MochiEventType,
  type MochiMood,
} from './lib/mochiDialogue.ts';
import { mochiVoice } from './lib/mochiVoice.ts';
import { soundFX } from './lib/sound.ts';
import { apiUrl, parseJsonResponse } from './lib/endpoints.ts';

function readStoredString(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [nickname, setNickname] = useState(() => readStoredString('oddsplit_nickname', ''));
  const [language, setLanguage] = useState<Language>(() => {
    const saved = readStoredString('oddsplit_lang', 'en');
    return saved === 'es' || saved === 'fr' || saved === 'de' ? saved : 'en';
  });
  const [muted, setMuted] = useState(() => soundFX.isMuted());
  const [volume, setVolume] = useState(() => soundFX.getVolume());
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [showDaily, setShowDaily] = useState(false);
  const [urlRoomCode, setUrlRoomCode] = useState('');

  // Mochi state & preferences
  const [mochiHidden, setMochiHidden] = useState(() => readStoredBool('mochi_hidden', false));
  const [mochiEco, setMochiEco] = useState(() => readStoredBool('mochi_eco', false));
  const [mochiState, setMochiState] = useState<{
    mood: MochiMood;
    line: string;
    key: number;
  }>(() => {
    const initial = mochiDialogue.pick('home_greet', 'en');
    return { mood: initial.mood, line: initial.line, key: 1 };
  });

  const {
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
  } = useRoomSocket();

  const triggerMochi = useCallback(
    (event: MochiEventType, payload: MochiDialoguePayload = {}, speak = true) => {
      const picked = mochiDialogue.pick(event, language, payload);
      setMochiState((prev) => ({
        mood: picked.mood,
        line: picked.line,
        key: prev.key + 1,
      }));
      if (speak && !mochiHidden) {
        mochiVoice.speak(picked.line, language);
      }
    },
    [language, mochiHidden]
  );

  // Subtle periodic wave while resting on the homepage
  useEffect(() => {
    if (room || showDaily || mochiHidden) return;
    let waveTimeout: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      setMochiState((prev) => ({ ...prev, mood: 'welcome' }));
      waveTimeout = setTimeout(() => {
        setMochiState((prev) =>
          prev.mood === 'welcome' ? { ...prev, mood: 'idle' } : prev
        );
      }, 2400);
    }, 11000);
    return () => {
      clearInterval(interval);
      if (waveTimeout) clearTimeout(waveTimeout);
    };
  }, [room, showDaily, mochiHidden]);

  // Keep TopBar / HomeView / GamePlayView mute & SFX volume synced with AudioSettingsModal
  useEffect(() => {
    const unsub = soundFX.subscribe((state) => {
      setMuted(state.muted);
      setVolume(state.sfxVolume);
    });
    return () => {
      unsub();
      soundFX.dispose();
    };
  }, []);

  // Sync adaptive background music mode with current screen & game phase
  useEffect(() => {
    if (room) {
      if (room.phase === 'LOBBY') soundFX.setMusicMode('lobby');
      else if (room.phase === 'PLAYING') soundFX.setMusicMode('gameplay');
      else if (room.phase === 'REVEAL') soundFX.setMusicMode('reveal');
      else soundFX.setMusicMode('podium');
    } else if (!showDaily) {
      soundFX.setMusicMode('idle');
    }
  }, [room?.phase, showDaily]);

  // Track room lifecycle events for genuine Mochi reactions
  const prevRoomCodeRef = useRef<string | null>(null);
  const prevPlayerIdsRef = useRef<Set<string>>(new Set());
  const prevPhaseRef = useRef<string | null>(null);
  const prevRoundRef = useRef<number>(0);
  const prevRevealRoundRef = useRef<number>(0);
  const prevMyScoreRef = useRef<number>(0);
  const lobbyCrowdTierRef = useRef<number>(0);
  const gameplayStreakRef = useRef<number>(0);
  const revealReactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRematchRef = useRef<boolean>(false);

  const getCrowdTier = (count: number) => (count >= 10 ? 3 : count >= 6 ? 2 : count >= 3 ? 1 : 0);

  useEffect(() => {
    const clearRevealTimer = () => {
      if (revealReactionTimerRef.current) {
        clearTimeout(revealReactionTimerRef.current);
        revealReactionTimerRef.current = null;
      }
    };

    if (!room) {
      autoRematchRef.current = false;
      if (prevRoomCodeRef.current !== null) {
        clearRevealTimer();
        prevRoomCodeRef.current = null;
        prevPlayerIdsRef.current = new Set();
        prevPhaseRef.current = null;
        prevRoundRef.current = 0;
        prevRevealRoundRef.current = 0;
        prevMyScoreRef.current = 0;
        lobbyCrowdTierRef.current = 0;
        gameplayStreakRef.current = 0;
        triggerMochi('home_greet', {}, false);
      }
      return;
    }

    // Entered a new room
    if (prevRoomCodeRef.current !== room.code) {
      clearRevealTimer();
      prevRoomCodeRef.current = room.code;
      prevPlayerIdsRef.current = new Set(room.players.map((p) => p.id));
      prevPhaseRef.current = room.phase;
      prevRoundRef.current = room.currentRound;
      prevRevealRoundRef.current = room.reveal?.roundNumber ?? 0;
      gameplayStreakRef.current = 0;

      const crowdTier = getCrowdTier(room.players.length);
      lobbyCrowdTierRef.current = crowdTier;
      const me = room.players.find((p) => p.id === room.myPlayerId);
      prevMyScoreRef.current = me?.score ?? 0;

      if (me?.isHost && room.players.length === 1 && room.phase === 'LOBBY') {
        soundFX.playRoomCreated();
      } else {
        soundFX.playRoomJoined();
      }

      if (room.phase === 'LOBBY' && crowdTier >= 1) {
        triggerMochi(
          'lobby_crowded',
          { playerName: me?.nickname, playerCount: room.players.length },
          true
        );
      } else {
        triggerMochi('player_joined', { playerName: me?.nickname }, true);
      }
      return;
    }

    // Detect another player joining (and react differently as lobby fills up)
    const currentIds = new Set(room.players.map((p) => p.id));
    for (const p of room.players) {
      if (!prevPlayerIdsRef.current.has(p.id) && p.id !== room.myPlayerId) {
        soundFX.playRoomJoined();
        const nextTier = getCrowdTier(room.players.length);
        if (nextTier > lobbyCrowdTierRef.current) {
          lobbyCrowdTierRef.current = nextTier;
          triggerMochi(
            'lobby_crowded',
            { playerName: p.nickname, playerCount: room.players.length },
            true
          );
        } else {
          triggerMochi('player_joined', { playerName: p.nickname }, true);
        }
        break;
      }
    }
    prevPlayerIdsRef.current = currentIds;

    // Detect round start
    if (
      room.phase === 'PLAYING' &&
      (prevPhaseRef.current !== 'PLAYING' || prevRoundRef.current !== room.currentRound)
    ) {
      clearRevealTimer();
      gameplayStreakRef.current = 0;
      triggerMochi('round_start', {}, true);
    }

    // Detect reveal phase reactions after a brief round-end relief beat
    if (
      room.phase === 'REVEAL' &&
      room.reveal &&
      prevRevealRoundRef.current !== room.reveal.roundNumber
    ) {
      prevRevealRoundRef.current = room.reveal.roundNumber;
      const answers = room.reveal.answers;
      const rareOrApex = answers.find(
        (a) =>
          !a.isJinxed &&
          (a.tier === 'mythic' || a.tier === 'epic' || a.isApexUnique)
      );
      const jinxed = answers.find((a) => a.isJinxed);

      clearRevealTimer();
      const delayMs = prevPhaseRef.current === 'PLAYING' ? 1100 : 180;
      revealReactionTimerRef.current = setTimeout(() => {
        if (rareOrApex && (rareOrApex.tier === 'mythic' || rareOrApex.tier === 'epic')) {
          triggerMochi(
            'rare_answer',
            {
              word: rareOrApex.displayWord,
              points: rareOrApex.splitPoints + rareOrApex.apexBonus,
            },
            true
          );
        } else if (jinxed) {
          triggerMochi(
            'jinx_detected',
            {
              word: jinxed.displayWord,
              splitCount: jinxed.playerIds.length,
            },
            true
          );
        } else if (rareOrApex) {
          triggerMochi(
            'rare_answer',
            {
              word: rareOrApex.displayWord,
              points: rareOrApex.splitPoints + rareOrApex.apexBonus,
            },
            true
          );
        } else if (answers.length > 0) {
          triggerMochi('reveal_calm', {}, true);
        }
      }, delayMs);
    }

    // Detect score increases
    const me = room.players.find((p) => p.id === room.myPlayerId);
    const currentScore = me?.score ?? 0;
    if (currentScore > prevMyScoreRef.current && room.phase === 'REVEAL') {
      soundFX.playScoreUp();
    }
    prevMyScoreRef.current = currentScore;

    // Detect winner celebration
    if (room.phase === 'GAME_OVER' && prevPhaseRef.current !== 'GAME_OVER') {
      clearRevealTimer();
      soundFX.playFinalWinner();
      revealReactionTimerRef.current = setTimeout(() => {
        soundFX.playMochiCelebrate();
      }, 420);
      const top = [...room.players].sort((a, b) => b.score - a.score)[0];
      triggerMochi('winner_announced', { winnerName: top?.nickname }, true);
    }

    prevPhaseRef.current = room.phase;
    prevRoundRef.current = room.currentRound;

    if (autoRematchRef.current && room.phase === 'LOBBY') {
      const hostMe = room.players.find((p) => p.id === room.myPlayerId && p.isHost);
      autoRematchRef.current = false;
      if (hostMe) {
        startGame();
      }
    }
  }, [room, triggerMochi, startGame]);

  // Clean up reveal timer on unmount
  useEffect(() => {
    return () => {
      if (revealReactionTimerRef.current) {
        clearTimeout(revealReactionTimerRef.current);
      }
    };
  }, []);

  // Occasional funny idle banter while players wait in the Lobby
  useEffect(() => {
    if (!room || room.phase !== 'LOBBY' || mochiHidden) return;
    const interval = setInterval(() => {
      triggerMochi('lobby_banter', { playerCount: room.players.length }, false);
    }, 14500);
    return () => clearInterval(interval);
  }, [room?.code, room?.phase, room?.players.length, mochiHidden, triggerMochi]);

  // Curious mid-round observation while players are thinking & typing answers
  useEffect(() => {
    if (!room || room.phase !== 'PLAYING' || !room.roundEndsAt || mochiHidden) return;
    const durationMs = room.settings.roundDurationSec * 1000;
    const triggerDelayMs = Math.max(6000, Math.min(12500, Math.floor(durationMs * 0.42)));

    const timer = setTimeout(() => {
      const serverNow = Date.now() + clockOffsetMs;
      const leftMs = (room.roundEndsAt ?? 0) - serverNow;
      if (leftMs > 7200) {
        triggerMochi('gameplay_thinking', {}, false);
      }
    }, triggerDelayMs);

    return () => clearTimeout(timer);
  }, [
    room?.code,
    room?.phase,
    room?.currentRound,
    room?.roundEndsAt,
    room?.settings.roundDurationSec,
    clockOffsetMs,
    mochiHidden,
    triggerMochi,
  ]);

  // Update greeting line cleanly when user changes homepage language
  useEffect(() => {
    if (!room && !showDaily) {
      triggerMochi('home_greet', {}, false);
    }
  }, [language]);

  // Handle shareable ?room=CODE links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setUrlRoomCode(code.trim().toUpperCase());
    }
  }, []);

  // Sync URL query param cleanly when joining/leaving room
  useEffect(() => {
    if (room?.code) {
      const url = new URL(window.location.href);
      url.searchParams.set('room', room.code);
      window.history.replaceState({}, '', url.toString());
    } else {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room') && !urlRoomCode) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [room?.code]);

  const handleNicknameChange = (name: string) => {
    setNickname(name);
    try {
      localStorage.setItem('oddsplit_nickname', name);
    } catch {
      // ignore
    }
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    try {
      localStorage.setItem('oddsplit_lang', lang);
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.setMuted(next);
    if (!next) {
      soundFX.unlockFromGesture();
      soundFX.playClick();
    }
  };

  const handleVolumeChange = (val: number) => {
    soundFX.setSfxVolume(val);
    if (muted && val > 0) {
      soundFX.setMuted(false);
    }
  };

  const handleToggleMochiHidden = () => {
    const next = !mochiHidden;
    setMochiHidden(next);
    if (next) mochiVoice.stop();
    try {
      localStorage.setItem('mochi_hidden', String(next));
    } catch {
      // ignore
    }
  };

  const handleToggleMochiEco = () => {
    const next = !mochiEco;
    setMochiEco(next);
    try {
      localStorage.setItem('mochi_eco', String(next));
    } catch {
      // ignore
    }
  };

  const effectiveNickname = nickname.trim() || 'Player';

  const handleCreateRoom = (packIds?: string[]) => {
    setShowDaily(false);
    createRoom(effectiveNickname, {
      language,
      packIds: packIds && packIds.length > 0 ? packIds : undefined,
    });
  };

  const handleJoinRoom = (code: string) => {
    setShowDaily(false);
    joinRoom(code, effectiveNickname);
  };

  const handleQuickPlay = async () => {
    setShowDaily(false);
    try {
      const res = await fetch(apiUrl('/api/rooms/quickplay'), { method: 'POST' });
      if (res.ok) {
        const data = await parseJsonResponse<{ action: 'join' | 'create'; code?: string }>(res);
        if (data?.action === 'join' && data.code) {
          joinRoom(data.code, effectiveNickname);
          return;
        }
      }
    } catch {
      // fallback to creating a room via WebSocket
    }
    createRoom(effectiveNickname, { language, privacy: 'public' });
  };

  const handleNavigateSection = (sectionId: string) => {
    setShowDaily(false);
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 30);
  };

  const handleLeave = () => {
    autoRematchRef.current = false;
    setUrlRoomCode('');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    leaveRoom();
  };

  const handlePlayAgainRematch = useCallback(() => {
    autoRematchRef.current = true;
    playAgain();
  }, [playAgain]);

  const handleReturnToLobby = useCallback(() => {
    autoRematchRef.current = false;
    playAgain();
  }, [playAgain]);

  const handleClickMochi = useCallback(() => {
    triggerMochi('clicked', {}, true);
  }, [triggerMochi]);

  const handleTimerLow = useCallback(() => {
    triggerMochi('timer_low', {}, true);
  }, [triggerMochi]);

  const handleRoundEnd = useCallback(() => {
    triggerMochi('round_ended', {}, false);
  }, [triggerMochi]);

  const lastPlayHoverAtRef = useRef(0);
  const handlePlayButtonHover = useCallback(
    (hovering: boolean) => {
      if (room || showDaily) return;
      if (hovering) {
        const now = Date.now();
        if (now - lastPlayHoverAtRef.current > 4500) {
          lastPlayHoverAtRef.current = now;
          triggerMochi('play_hover', {}, false);
        } else {
          setMochiState((prev) => ({ ...prev, mood: 'excited' }));
        }
      } else {
        setMochiState((prev) =>
          prev.mood === 'excited' ? { ...prev, mood: 'idle' } : prev
        );
      }
    },
    [room, showDaily, triggerMochi]
  );

  const handleAnswerFeedback = useCallback(
    (ok: boolean, word: string) => {
      const submittedCount = room?.mySubmissions.length ?? 0;
      if (
        ok &&
        (submittedCount === 3 || submittedCount === 6) &&
        gameplayStreakRef.current < submittedCount
      ) {
        gameplayStreakRef.current = submittedCount;
        triggerMochi('gameplay_streak', { streakCount: submittedCount }, false);
        return;
      }
      triggerMochi(ok ? 'word_accepted' : 'word_rejected', { word }, false);
    },
    [room?.mySubmissions.length, triggerMochi]
  );

  const mochiProps: MochiCompanionProps = {
    mood: mochiState.mood,
    line: mochiState.line,
    lineKey: mochiState.key,
    language,
    hidden: mochiHidden,
    ecoMode: mochiEco,
    onToggleHidden: handleToggleMochiHidden,
    onToggleEco: handleToggleMochiEco,
    onClickMascot: handleClickMochi,
  };

  return (
    <div className="min-h-screen flex flex-col text-[#24114A]">
      <TopBar
        language={language}
        inRoom={Boolean(room)}
        inDaily={showDaily && !room}
        muted={muted}
        onNavigateSection={handleNavigateSection}
        onCreateRoom={() => handleCreateRoom()}
        onLeaveRoom={handleLeave}
        onOpenDaily={() => setShowDaily(true)}
        onBackHome={() => setShowDaily(false)}
        onOpenAudio={() => setAudioSettingsOpen(true)}
      />

      {audioSettingsOpen && (
        <Suspense fallback={null}>
          <AudioSettingsModal
            open={audioSettingsOpen}
            language={language}
            onClose={() => setAudioSettingsOpen(false)}
          />
        </Suspense>
      )}

      <div className="flex-1">
        {room ? (
          room.phase === 'LOBBY' ? (
            <LobbyView
              room={room}
              language={language}
              mochi={mochiProps}
              onUpdateSettings={updateSettings}
              onKickPlayer={kickPlayer}
              onStartGame={startGame}
            />
          ) : (
            <Suspense
              fallback={
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-center text-sm font-bold text-[#5B388B]">
                  Loading round...
                </div>
              }
            >
              {room.phase === 'PLAYING' ? (
                <GamePlayView
                  room={room}
                  language={language}
                  clockOffsetMs={clockOffsetMs}
                  lastFeedback={lastFeedback}
                  muted={muted}
                  mochi={mochiProps}
                  onToggleMute={handleToggleMute}
                  onSubmitWord={submitWord}
                  onTimerLowTrigger={handleTimerLow}
                  onRoundEndTrigger={handleRoundEnd}
                  onAnswerFeedback={handleAnswerFeedback}
                />
              ) : room.phase === 'REVEAL' ? (
                <RevealView
                  room={room}
                  language={language}
                  mochi={mochiProps}
                  onNextRound={nextRound}
                />
              ) : (
                <GameOverView
                  room={room}
                  language={language}
                  mochi={mochiProps}
                  onPlayAgain={handlePlayAgainRematch}
                  onReturnToLobby={handleReturnToLobby}
                  onLeaveRoom={handleLeave}
                />
              )}
            </Suspense>
          )
        ) : showDaily ? (
          <Suspense
            fallback={
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-center text-sm font-bold text-[#5B388B]">
                Loading Daily Challenge...
              </div>
            }
          >
            <DailyChallengeView
              nickname={effectiveNickname}
              language={language}
              onBackHome={() => setShowDaily(false)}
            />
          </Suspense>
        ) : (
          <HomeView
            nickname={nickname}
            onNicknameChange={handleNicknameChange}
            language={language}
            onLanguageChange={handleLanguageChange}
            muted={muted}
            volume={volume}
            onToggleMute={handleToggleMute}
            onVolumeChange={handleVolumeChange}
            initialRoomCode={urlRoomCode}
            joining={joining}
            errorMsg={errorMsg}
            onDismissError={clearError}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onQuickPlay={handleQuickPlay}
            onOpenDaily={() => setShowDaily(true)}
            mochi={mochiProps}
            onPlayHover={handlePlayButtonHover}
          />
        )}
      </div>

      <footer className="border-t-2 border-[#EAE0FF] bg-white/75 py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-medium text-[#5B388B]/80">
          <span>OddSplit · Real-Time Word-Rarity Party Game</span>
          <span>No account required · Up to 20 players per room</span>
        </div>
      </footer>
    </div>
  );
}
