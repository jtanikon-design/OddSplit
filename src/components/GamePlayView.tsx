import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock, Send, Volume2, VolumeX, XCircle } from 'lucide-react';
import { QUESTION_PACKS } from '../../shared/questions.ts';
import type { Language, RoomStateSnapshot } from '../../shared/types.ts';
import type { SubmitFeedback } from '../hooks/useRoomSocket.ts';
import { UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';

interface GamePlayViewProps {
  room: RoomStateSnapshot;
  language: Language;
  clockOffsetMs: number;
  lastFeedback: SubmitFeedback | null;
  muted: boolean;
  mochi: MochiCompanionProps;
  onToggleMute: () => void;
  onSubmitWord: (word: string) => void;
  onTimerLowTrigger?: () => void;
  onRoundEndTrigger?: () => void;
  onAnswerFeedback?: (ok: boolean, word: string) => void;
}

export const GamePlayView: React.FC<GamePlayViewProps> = ({
  room,
  language,
  clockOffsetMs,
  lastFeedback,
  muted,
  mochi,
  onToggleMute,
  onSubmitWord,
  onTimerLowTrigger,
  onRoundEndTrigger,
  onAnswerFeedback,
}) => {
  const t = UI_TEXT[language];
  const promptLang = room.settings.language || language;
  const [inputValue, setInputValue] = useState('');
  const [remainingMs, setRemainingMs] = useState<number>(room.settings.roundDurationSec * 1000);
  const [shakeKey, setShakeKey] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const lowTriggeredRef = useRef<boolean>(false);
  const roundEndedTriggeredRef = useRef<boolean>(false);
  const lastFeedbackIdRef = useRef<number | null>(null);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const packMeta = QUESTION_PACKS.find((p) => p.id === room.currentPrompt?.packId);

  useEffect(() => {
    setInputValue('');
    lastTickSecondRef.current = null;
    lowTriggeredRef.current = false;
    roundEndedTriggeredRef.current = false;
    soundFX.playRoundStart();
    const countdownCueTimer = setTimeout(() => {
      soundFX.playCountdownBegin();
    }, 240);
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => {
      clearTimeout(countdownCueTimer);
      clearTimeout(focusTimer);
    };
  }, [room.currentRound, room.currentPrompt?.id]);

  useEffect(() => {
    if (!room.roundEndsAt) return;
    const totalMs = room.settings.roundDurationSec * 1000;

    const update = () => {
      const serverNow = Date.now() + clockOffsetMs;
      const left = Math.max(0, room.roundEndsAt! - serverNow);
      setRemainingMs(left);

      const sec = Math.ceil(left / 1000);
      if (sec > 0 && sec <= 5 && !lowTriggeredRef.current) {
        lowTriggeredRef.current = true;
        onTimerLowTrigger?.();
      }
      if (sec > 0 && sec <= 5 && sec !== lastTickSecondRef.current) {
        lastTickSecondRef.current = sec;
        soundFX.playTick(sec <= 3);
      }
      if (left <= 0) {
        setRemainingMs(0);
        if (!roundEndedTriggeredRef.current) {
          roundEndedTriggeredRef.current = true;
          soundFX.playTimerEnd();
          onRoundEndTrigger?.();
        }
      }
      return totalMs;
    };

    update();
    const interval = setInterval(update, 80);
    return () => clearInterval(interval);
  }, [room.roundEndsAt, room.settings.roundDurationSec, clockOffsetMs, onTimerLowTrigger, onRoundEndTrigger]);

  useEffect(() => {
    if (!lastFeedback || lastFeedback.id === lastFeedbackIdRef.current) return;
    lastFeedbackIdRef.current = lastFeedback.id;
    if (lastFeedback.ok) {
      soundFX.playAccepted();
    } else {
      soundFX.playRejected();
      setShakeKey((k) => k + 1);
    }
    onAnswerFeedback?.(lastFeedback.ok, lastFeedback.word);
  }, [lastFeedback, onAnswerFeedback]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || remainingMs <= 0) return;
    onSubmitWord(trimmed);
    setInputValue('');
    inputRef.current?.focus();
  };

  const totalDurationMs = room.settings.roundDurationSec * 1000;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isUrgent = secondsLeft <= 5;
  const effectiveMochiMood = isUrgent ? 'nervous' : mochi.mood;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-12 space-y-6">
      {/* Compact Top HUD */}
      <div className="mochi-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-display font-extrabold text-[#24114A] tabular-nums">
            {t.roundOf} {room.currentRound} / {room.totalRounds}
          </span>
          {packMeta && (
            <>
              <span className="text-violet-300" aria-hidden="true">
                ·
              </span>
              <span className="text-[#4C2A85]/85 font-semibold">{packMeta.name[language]}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="text-sm font-semibold text-[#4C2A85]/85 tabular-nums">
            {t.totalScore}:{' '}
            <span className="font-mono font-bold text-[#24114A]">
              {(me?.score ?? 0).toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? t.soundMuted : t.soundOn}
            className="p-2 text-[#24114A] hover:bg-[#EFE7FF] bg-[#F7F3FF] border border-[#E2D4FF] rounded-xl transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Primary Focus: Question Card + Transparent 3D Mochi beside it (never blocking input or timer) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <section className="mochi-card lg:col-span-9 animate-card-enter rounded-[32px] p-6 sm:p-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h1
                className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#24114A] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {room.currentPrompt?.title[promptLang]}
              </h1>
              <p className="text-sm sm:text-base font-medium text-[#4C2A85]/80">
                {room.currentPrompt?.subtitle[promptLang]}
              </p>
            </div>

            <div
              className={`shrink-0 flex flex-col items-center sm:items-end justify-center px-5 py-3 rounded-2xl border-2 transition-colors ${
                isUrgent
                  ? 'bg-[#FFF1F5] border-rose-300 text-rose-600'
                  : 'bg-[#F7F3FF] border-[#E2D4FF] text-[#24114A]'
              }`}
            >
              <div className="text-3xl sm:text-4xl font-mono font-bold tabular-nums leading-none">
                {secondsLeft}s
              </div>
              <div className="text-xs font-bold opacity-80 mt-1">{t.secondsLeft}</div>
            </div>
          </div>

          {/* Countdown Progress Bar */}
          <div className="w-full h-3.5 bg-[#EFE7FF] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ease-linear rounded-full ${
                isUrgent
                  ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                  : 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Private Answer Input */}
          <form
            key={shakeKey}
            onSubmit={handleSubmit}
            className={`flex flex-col sm:flex-row gap-3 ${
              lastFeedback && !lastFeedback.ok ? 'animate-shake' : ''
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={remainingMs <= 0}
              placeholder={t.typeAnswerPlaceholder}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 min-w-0 px-5 py-4 text-base sm:text-lg font-semibold bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-[#24114A] placeholder:text-violet-400 focus:outline-none focus:border-violet-600 focus:bg-white disabled:opacity-60 transition-colors"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || remainingMs <= 0}
              className="mochi-btn-primary px-7 py-4 text-base font-bold disabled:opacity-45 disabled:cursor-not-allowed rounded-2xl flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{t.submitBtn}</span>
            </button>
          </form>

          {/* Submission Feedback */}
          <div className="min-h-6 flex items-center">
            {lastFeedback && (
              <div
                className={`flex items-center gap-2 text-sm font-bold ${
                  lastFeedback.ok ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {lastFeedback.ok ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {t.acceptedMsg} — {lastFeedback.word}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {lastFeedback.reason === 'duplicate' ? t.duplicateMsg : t.invalidMsg} (
                      {lastFeedback.word})
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Integrated Transparent 3D Mochi Companion beside the Question Card */}
        <aside className="lg:col-span-3 flex items-center justify-center">
          <MochiMascot placement="gameplay" {...mochi} mood={effectiveMochiMood} />
        </aside>
      </div>

      {/* Bottom Split: Your Private Answers & Room Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="mochi-card lg:col-span-7 rounded-[28px] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold font-display text-[#24114A] flex items-center gap-2">
              <Lock className="w-4 h-4 text-violet-600" />
              <span>{t.yourLockedAnswers}</span>
            </h2>
            <span className="text-xs font-mono font-bold text-[#7C3AED] tabular-nums">
              {room.mySubmissions.length}
            </span>
          </div>

          {room.mySubmissions.length === 0 ? (
            <p className="text-sm text-[#5B388B]/75 py-2">{t.noAnswersYet}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {room.mySubmissions.map((sub) => (
                <div
                  key={sub.canonical}
                  className="animate-pop-in px-3.5 py-2 bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-sm font-bold text-[#24114A]"
                >
                  {sub.displayWord}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mochi-card lg:col-span-5 rounded-[28px] p-6 space-y-4">
          <h2 className="text-base font-extrabold font-display text-[#24114A]">
            {t.playersActivity}
          </h2>
          <div className="divide-y divide-[#EFE7FF]">
            {room.players.map((p) => (
              <div
                key={p.id}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="font-semibold text-[#24114A] truncate">
                    {p.nickname}
                    {p.id === room.myPlayerId ? ` (${t.youTag})` : ''}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#7C3AED] tabular-nums shrink-0">
                  {p.submittedCount} {t.answersCount}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
