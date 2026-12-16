import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Crown,
  Gem,
  Play,
  Send,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  DailyChallengeInfo,
  DailyLeaderboardEntry,
  Language,
  RarityTier,
} from '../../shared/types.ts';
import { TIER_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { apiUrl, parseJsonResponse } from '../lib/endpoints.ts';
import { soundFX } from '../lib/sound.ts';

interface DailyChallengeViewProps {
  nickname: string;
  language: Language;
  onBackHome: () => void;
}

interface DailyRoundResult {
  promptId: string;
  evaluated: {
    canonical: string;
    tier: RarityTier;
    points: number;
    isApex: boolean;
    apexBonus: number;
  }[];
  roundTotal: number;
  missedGems: { word: string; tier: RarityTier; basePoints: number }[];
}

export const DailyChallengeView: React.FC<DailyChallengeViewProps> = ({
  nickname,
  language,
  onBackHome,
}) => {
  const t = UI_TEXT[language];
  const [info, setInfo] = useState<DailyChallengeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [phase, setPhase] = useState<'INTRO' | 'PLAYING' | 'RESULTS'>('INTRO');
  const [roundIndex, setRoundIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState(30000);
  const [inputVal, setInputVal] = useState('');
  const [roundWords, setRoundWords] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [results, setResults] = useState<{
    totalScore: number;
    roundResults: DailyRoundResult[];
    leaderboard: DailyLeaderboardEntry[];
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lowTriggeredRef = useRef<boolean>(false);
  const submittingRef = useRef(false);

  const loadDaily = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(apiUrl('/api/daily'));
      const data = await parseJsonResponse<DailyChallengeInfo & { error?: string }>(res);
      if (!res.ok) {
        setLoadError(data?.error || `Unable to load Daily Challenge (HTTP ${res.status}).`);
        return;
      }
      if (!data) {
        setLoadError('Daily Challenge endpoint did not return JSON.');
        return;
      }
      setInfo(data);
    } catch {
      setLoadError('Could not reach the game server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDaily();
  }, []);

  const currentPrompt = info?.prompts[roundIndex] ?? null;

  useEffect(() => {
    if (phase === 'PLAYING') soundFX.setMusicMode('gameplay');
    else if (phase === 'RESULTS') soundFX.setMusicMode('podium');
    else soundFX.setMusicMode('idle');
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING' || !info) return;

    const durationMs = info.roundDurationSec * 1000;
    const endsAt = Date.now() + durationMs;
    lastTickRef.current = null;
    lowTriggeredRef.current = false;
    setRemainingMs(durationMs);
    soundFX.playRoundStart();
    const cueTimer = setTimeout(() => {
      soundFX.playCountdownBegin();
    }, 240);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 60);

    const interval = setInterval(() => {
      const left = Math.max(0, endsAt - Date.now());
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (sec > 0 && sec <= 5 && !lowTriggeredRef.current) {
        lowTriggeredRef.current = true;
      }
      if (sec > 0 && sec <= 5 && sec !== lastTickRef.current) {
        lastTickRef.current = sec;
        soundFX.playTick(sec <= 3);
      }
      if (left <= 0) {
        clearInterval(interval);
        soundFX.playTimerEnd();
        if (roundIndex + 1 < info.prompts.length) {
          setRoundIndex((i) => i + 1);
          setInputVal('');
          setFeedback(null);
        } else {
          finishDailyRun();
        }
      }
    }, 80);

    return () => {
      clearTimeout(cueTimer);
      clearTimeout(focusTimer);
      clearInterval(interval);
    };
  }, [phase, roundIndex, info]);

  const finishDailyRun = async () => {
    if (!info || submittingRef.current) return;
    submittingRef.current = true;
    try {
      const payload = {
        nickname: nickname || 'Player',
        rounds: info.prompts.map((p) => ({
          promptId: p.id,
          words: roundWordsRef.current[p.id] ?? [],
        })),
      };
      const res = await fetch(apiUrl('/api/daily/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonResponse<{
        totalScore: number;
        roundResults: DailyRoundResult[];
        leaderboard: DailyLeaderboardEntry[];
        error?: string;
      }>(res);
      if (res.ok && data) {
        setResults(data);
        setInfo((prev) => (prev ? { ...prev, leaderboard: data.leaderboard } : prev));
        setPhase('RESULTS');
        soundFX.playDailyComplete();
      } else {
        setLoadError(data?.error || `Unable to submit Daily Challenge (HTTP ${res.status}).`);
        setPhase('INTRO');
      }
    } catch {
      setLoadError('Could not reach the game server to submit your Daily Challenge.');
      setPhase('INTRO');
    } finally {
      submittingRef.current = false;
    }
  };

  const roundWordsRef = useRef<Record<string, string[]>>({});
  useEffect(() => {
    roundWordsRef.current = roundWords;
  }, [roundWords]);

  const handleStart = () => {
    soundFX.playClick();
    setRoundWords({});
    roundWordsRef.current = {};
    setRoundIndex(0);
    setFeedback(null);
    setResults(null);
    setPhase('PLAYING');
  };

  const handleWordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPrompt || remainingMs <= 0) return;
    const raw = inputVal.trim();
    if (!raw) return;
    setInputVal('');
    inputRef.current?.focus();

    try {
      const res = await fetch(apiUrl('/api/daily/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptId: currentPrompt.id, word: raw }),
      });
      const data = await parseJsonResponse<{ ok: boolean; canonical?: string }>(res);
      if (!data || !data.ok || !data.canonical) {
        soundFX.playRejected();
        setFeedback({ ok: false, msg: `${t.invalidMsg} (${raw})` });
        return;
      }

      const existing = roundWordsRef.current[currentPrompt.id] ?? [];
      if (existing.includes(data.canonical)) {
        soundFX.playRejected();
        setFeedback({ ok: false, msg: `${t.duplicateMsg} (${data.canonical})` });
        return;
      }

      const updated = [data.canonical, ...existing];
      const nextMap = { ...roundWordsRef.current, [currentPrompt.id]: updated };
      roundWordsRef.current = nextMap;
      setRoundWords(nextMap);
      soundFX.playAccepted();
      setFeedback({ ok: true, msg: `${t.acceptedMsg} — ${data.canonical}` });
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="mochi-card rounded-[28px] p-8 text-sm font-semibold text-[#4C2A85]">
          Loading Daily Challenge...
        </div>
      </main>
    );
  }

  if (loadError || !info) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="mochi-card rounded-[28px] p-8 space-y-4">
          <div className="text-sm font-bold text-rose-700">
            {loadError || 'Unable to load Daily Challenge.'}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={loadDaily}
              className="mochi-btn-primary px-5 py-2.5 text-xs font-bold rounded-2xl cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="mochi-btn-soft px-5 py-2.5 text-xs font-bold rounded-2xl cursor-pointer"
            >
              {t.backHome}
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'PLAYING' && currentPrompt) {
    const durationMs = info.roundDurationSec * 1000;
    const pct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
    const secs = Math.ceil(remainingMs / 1000);
    const words = roundWords[currentPrompt.id] ?? [];

    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-6">
        <div className="mochi-card rounded-2xl px-5 py-3.5 flex items-center justify-between text-sm">
          <span className="font-display font-extrabold text-[#24114A] tabular-nums">
            {t.dailyTitle} · {t.roundOf} {roundIndex + 1} / {info.prompts.length}
          </span>
          <span className="font-mono font-bold text-[#7C3AED] tabular-nums">
            {info.dateKey}
          </span>
        </div>

        <section className="mochi-card animate-card-enter rounded-[32px] p-6 sm:p-10 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-[#24114A]">
                {currentPrompt.title[language]}
              </h1>
              <p className="text-sm text-[#4C2A85]/80">{currentPrompt.subtitle[language]}</p>
            </div>
            <div
              className={`px-4 py-2 rounded-2xl border-2 font-mono font-bold text-2xl tabular-nums shrink-0 ${
                secs <= 5
                  ? 'bg-[#FFF1F5] border-rose-300 text-rose-600'
                  : 'bg-[#F7F3FF] border-[#E2D4FF] text-[#24114A]'
              }`}
            >
              {secs}s
            </div>
          </div>

          <div className="w-full h-3.5 bg-[#EFE7FF] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ease-linear rounded-full ${
                secs <= 5
                  ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                  : 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <form onSubmit={handleWordSubmit} className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={t.typeAnswerPlaceholder}
              autoComplete="off"
              className="flex-1 min-w-0 px-5 py-4 text-base font-semibold bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-[#24114A] focus:outline-none focus:border-violet-600 focus:bg-white transition-colors"
            />
            <button
              type="submit"
              disabled={!inputVal.trim()}
              className="mochi-btn-primary px-6 py-4 text-sm font-bold disabled:opacity-45 rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{t.submitBtn}</span>
            </button>
          </form>

          {feedback && (
            <div
              className={`flex items-center gap-2 text-sm font-bold ${
                feedback.ok ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          <div className="pt-2 border-t border-[#EFE7FF]">
            <div className="text-xs font-bold text-[#4C2A85]/80 mb-2 tabular-nums">
              {t.yourLockedAnswers} ({words.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {words.map((w) => (
                <span
                  key={w}
                  className="animate-pop-in px-3.5 py-1.5 bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-sm font-bold text-[#24114A]"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-8 animate-card-enter">
      <section className="bg-gradient-to-r from-[#F2EAFF] via-white to-[#ECFDF5] border-2 border-[#E2D4FF] rounded-[28px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-[0_14px_36px_-18px_rgba(109,40,217,0.2)]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
            <Calendar className="w-4 h-4" />
            <span>{info.dateKey}</span>
          </div>
          <h1 className="text-3xl font-extrabold font-display text-[#24114A]">
            {t.dailyTitle}
          </h1>
          <p className="text-sm text-[#4C2A85]/85 max-w-xl">{t.dailySubtitle}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {phase === 'INTRO' ? (
            <button
              type="button"
              onClick={handleStart}
              onMouseEnter={() => soundFX.playHover()}
              className="mochi-btn-primary px-6 py-3.5 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.startDaily}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onBackHome();
              }}
              className="mochi-btn-soft px-5 py-3 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.backHome}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {phase === 'RESULTS' && results && (
        <section className="space-y-4">
          <div className="bg-gradient-to-r from-[#FEF9C3] via-white to-[#FFEAF2] border-2 border-amber-300 rounded-[28px] p-6 flex items-center justify-between shadow-xs">
            <div>
              <div className="text-xs font-bold text-amber-800">
                {nickname || 'Player'} · {info.dateKey}
              </div>
              <div className="text-2xl font-extrabold font-display text-[#24114A]">
                Daily Run Complete
              </div>
            </div>
            <div className="text-3xl font-mono font-extrabold text-amber-700 tabular-nums">
              {results.totalScore.toLocaleString()} pts
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {results.roundResults.map((rr, idx) => {
              const p = info.prompts.find((pr) => pr.id === rr.promptId);
              return (
                <div
                  key={rr.promptId}
                  className="mochi-card rounded-[28px] p-5 space-y-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#7C3AED] tabular-nums">
                      {t.roundScore} {idx + 1} · +{rr.roundTotal.toLocaleString()} pts
                    </div>
                    <h3 className="text-base font-extrabold font-display text-[#24114A]">
                      {p?.title[language]}
                    </h3>
                  </div>
                  <div className="divide-y divide-[#EFE7FF] text-xs">
                    {rr.evaluated.length === 0 ? (
                      <div className="py-2 text-[#5B388B]/70">No answers scored</div>
                    ) : (
                      rr.evaluated.map((ev) => (
                        <div
                          key={ev.canonical}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-[#24114A] flex items-center gap-1">
                            {ev.canonical}
                            {ev.isApex && <Crown className="w-3 h-3 text-amber-500" />}
                          </span>
                          <span className="font-mono font-semibold text-[#7C3AED] tabular-nums">
                            {TIER_LABELS[language][ev.tier]} · +
                            {(ev.points + ev.apexBonus).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  {rr.missedGems.length > 0 && (
                    <div className="pt-2 border-t border-[#EFE7FF] text-xs text-[#4C2A85]/80 flex items-start gap-1.5">
                      <Gem className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>
                        Gems: {rr.missedGems.map((g) => g.word).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Today's Daily Leaderboard */}
      <section className="mochi-card rounded-[28px] p-6 space-y-4">
        <h2 className="text-lg font-extrabold font-display text-[#24114A] flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <span>{t.dailyLeaderboard}</span>
        </h2>

        {info.leaderboard.length === 0 ? (
          <p className="text-sm text-[#4C2A85]/80">{t.dailyEmptyBoard}</p>
        ) : (
          <div className="divide-y divide-[#EFE7FF]">
            {info.leaderboard.map((entry, idx) => (
              <div
                key={`${entry.nickname}-${entry.completedAt}-${idx}`}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 font-mono font-bold text-[#7C3AED] tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#24114A] truncate">
                      {entry.nickname}
                    </div>
                    {entry.bestWord && (
                      <div className="text-xs text-[#5B388B]/75 tabular-nums">
                        Best: {entry.bestWord} ({entry.bestWordPoints.toLocaleString()} pts)
                      </div>
                    )}
                  </div>
                </div>
                <div className="font-mono font-extrabold text-[#24114A] tabular-nums shrink-0">
                  {entry.score.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
