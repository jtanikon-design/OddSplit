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
import { soundFX } from '../lib/sound.ts';

interface DailyChallengeViewProps {
  nickname: string;
  language: Language;
  onBackHome: () => void;
  onDailyEvent?: (event: 'round_start' | 'timer_low' | 'winner_announced', payload?: { winnerName?: string }) => void;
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
  onDailyEvent,
}) => {
  const t = UI_TEXT[language];
  const [info, setInfo] = useState<DailyChallengeInfo | null>(null);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/daily');
        if (res.ok) {
          const data = (await res.json()) as DailyChallengeInfo;
          setInfo(data);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const currentPrompt = info?.prompts[roundIndex] ?? null;

  useEffect(() => {
    if (phase !== 'PLAYING' || !info) return;

    const durationMs = info.roundDurationSec * 1000;
    const endsAt = Date.now() + durationMs;
    lastTickRef.current = null;
    lowTriggeredRef.current = false;
    setRemainingMs(durationMs);
    soundFX.playRoundStart();
    onDailyEvent?.('round_start');
    setTimeout(() => inputRef.current?.focus(), 60);

    const interval = setInterval(() => {
      const left = Math.max(0, endsAt - Date.now());
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (sec > 0 && sec <= 5 && !lowTriggeredRef.current) {
        lowTriggeredRef.current = true;
        onDailyEvent?.('timer_low');
      }
      if (sec > 0 && sec <= 5 && sec !== lastTickRef.current) {
        lastTickRef.current = sec;
        soundFX.playTick(sec <= 3);
      }
      if (left <= 0) {
        clearInterval(interval);
        if (roundIndex + 1 < info.prompts.length) {
          setRoundIndex((i) => i + 1);
          setInputVal('');
          setFeedback(null);
        } else {
          finishDailyRun();
        }
      }
    }, 80);

    return () => clearInterval(interval);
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
      const res = await fetch('/api/daily/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          totalScore: number;
          roundResults: DailyRoundResult[];
          leaderboard: DailyLeaderboardEntry[];
        };
        setResults(data);
        setInfo((prev) => (prev ? { ...prev, leaderboard: data.leaderboard } : prev));
        setPhase('RESULTS');
        soundFX.playCrown();
        onDailyEvent?.('winner_announced', { winnerName: nickname || 'Player' });
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const roundWordsRef = useRef<Record<string, string[]>>({});
  useEffect(() => {
    roundWordsRef.current = roundWords;
  }, [roundWords]);

  const handleStart = () => {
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
      const res = await fetch('/api/daily/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptId: currentPrompt.id, word: raw }),
      });
      const data = (await res.json()) as { ok: boolean; canonical?: string };
      if (!data.ok || !data.canonical) {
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

  if (loading || !info) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white/95 border border-violet-200 rounded-3xl p-8 text-sm font-semibold text-[#4C1D95]">
          Loading Daily Challenge...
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
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-32 sm:pb-12 space-y-6">
        <div className="bg-white/95 border border-violet-200 rounded-2xl px-5 py-3.5 flex items-center justify-between text-sm shadow-xs">
          <span className="font-display font-extrabold text-[#2E1065] tabular-nums">
            {t.dailyTitle} · {t.roundOf} {roundIndex + 1} / {info.prompts.length}
          </span>
          <span className="font-mono font-bold text-violet-700 tabular-nums">
            {info.dateKey}
          </span>
        </div>

        <section className="animate-card-enter bg-white border-2 border-violet-200 rounded-3xl p-6 sm:p-10 space-y-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-[#1E103C]">
                {currentPrompt.title[language]}
              </h1>
              <p className="text-sm text-[#4C1D95]/75">{currentPrompt.subtitle[language]}</p>
            </div>
            <div
              className={`px-4 py-2 rounded-2xl border-2 font-mono font-bold text-2xl tabular-nums shrink-0 ${
                secs <= 5
                  ? 'bg-rose-50 border-rose-300 text-rose-600'
                  : 'bg-violet-50 border-violet-200 text-[#2E1065]'
              }`}
            >
              {secs}s
            </div>
          </div>

          <div className="w-full h-3 bg-violet-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ease-linear rounded-full ${
                secs <= 5
                  ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                  : 'bg-gradient-to-r from-violet-600 to-purple-500'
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
              className="flex-1 min-w-0 px-5 py-4 text-base font-semibold bg-violet-50/50 border-2 border-violet-200 rounded-2xl text-[#1E103C] focus:outline-none focus:border-violet-600 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!inputVal.trim()}
              className="px-6 py-4 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:opacity-45 rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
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

          <div className="pt-2 border-t border-violet-100">
            <div className="text-xs font-bold text-[#4C1D95]/75 mb-2 tabular-nums">
              {t.yourLockedAnswers} ({words.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {words.map((w) => (
                <span
                  key={w}
                  className="animate-pop-in px-3.5 py-1.5 bg-violet-50 border border-violet-200 rounded-xl text-sm font-bold text-[#2E1065]"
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
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-32 sm:pb-12 space-y-8 animate-card-enter">
      <section className="bg-gradient-to-r from-[#EDE9FE] via-white to-[#D1FAE5]/50 border border-violet-200 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
            <Calendar className="w-4 h-4" />
            <span>{info.dateKey}</span>
          </div>
          <h1 className="text-3xl font-extrabold font-display text-[#1E103C]">
            {t.dailyTitle}
          </h1>
          <p className="text-sm text-[#3B2667]/80 max-w-xl">{t.dailySubtitle}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {phase === 'INTRO' ? (
            <button
              type="button"
              onClick={handleStart}
              className="px-6 py-3.5 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-violet-600/20"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.startDaily}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackHome}
              className="px-5 py-3 text-sm font-bold text-[#2E1065] bg-white hover:bg-violet-50 border border-violet-200 rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.backHome}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {phase === 'RESULTS' && results && (
        <section className="space-y-4">
          <div className="bg-gradient-to-r from-[#FEF9C3] to-white border-2 border-amber-300 rounded-3xl p-6 flex items-center justify-between shadow-xs">
            <div>
              <div className="text-xs font-bold text-amber-800">
                {nickname || 'Player'} · {info.dateKey}
              </div>
              <div className="text-2xl font-extrabold font-display text-[#1E103C]">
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
                  className="bg-white/95 border border-violet-200 rounded-3xl p-5 space-y-3 shadow-xs"
                >
                  <div>
                    <div className="text-xs font-bold text-violet-700 tabular-nums">
                      {t.roundScore} {idx + 1} · +{rr.roundTotal.toLocaleString()} pts
                    </div>
                    <h3 className="text-base font-extrabold font-display text-[#1E103C]">
                      {p?.title[language]}
                    </h3>
                  </div>
                  <div className="divide-y divide-violet-100 text-xs">
                    {rr.evaluated.length === 0 ? (
                      <div className="py-2 text-[#4C1D95]/65">No answers scored</div>
                    ) : (
                      rr.evaluated.map((ev) => (
                        <div
                          key={ev.canonical}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-[#1E103C] flex items-center gap-1">
                            {ev.canonical}
                            {ev.isApex && <Crown className="w-3 h-3 text-amber-500" />}
                          </span>
                          <span className="font-mono font-semibold text-violet-700 tabular-nums">
                            {TIER_LABELS[language][ev.tier]} · +
                            {(ev.points + ev.apexBonus).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  {rr.missedGems.length > 0 && (
                    <div className="pt-2 border-t border-violet-100 text-xs text-[#4C1D95]/75 flex items-start gap-1.5">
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
      <section className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-4 shadow-xs">
        <h2 className="text-lg font-extrabold font-display text-[#1E103C] flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <span>{t.dailyLeaderboard}</span>
        </h2>

        {info.leaderboard.length === 0 ? (
          <p className="text-sm text-[#4C1D95]/75">{t.dailyEmptyBoard}</p>
        ) : (
          <div className="divide-y divide-violet-100">
            {info.leaderboard.map((entry, idx) => (
              <div
                key={`${entry.nickname}-${entry.completedAt}-${idx}`}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 font-mono font-bold text-violet-500 tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#1E103C] truncate">
                      {entry.nickname}
                    </div>
                    {entry.bestWord && (
                      <div className="text-xs text-[#4C1D95]/75 tabular-nums">
                        Best: {entry.bestWord} ({entry.bestWordPoints.toLocaleString()} pts)
                      </div>
                    )}
                  </div>
                </div>
                <div className="font-mono font-extrabold text-[#2E1065] tabular-nums shrink-0">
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
