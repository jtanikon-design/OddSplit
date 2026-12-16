import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { QUESTION_PACKS } from '../../shared/questions.ts';
import type { Language, RoomStateSnapshot } from '../../shared/types.ts';
import type { SubmitFeedback } from '../hooks/useRoomSocket.ts';
import { UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';
import { ParticleBurst, prefersReducedMotion } from './TransitionEffects.tsx';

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

type IntroStep = '3' | '2' | '1' | 'GO!' | 'ROUND' | null;

function computeRemainingMs(
  roundEndsAt: number | null,
  durationSec: number,
  clockOffsetMs: number
): number {
  if (!roundEndsAt) return durationSec * 1000;
  return Math.max(0, roundEndsAt - (Date.now() + clockOffsetMs));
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
  const durationSec = room.roundDurationSec || room.settings.roundDurationSec;
  const [inputValue, setInputValue] = useState('');
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    computeRemainingMs(room.roundEndsAt, durationSec, clockOffsetMs)
  );
  const [shakeKey, setShakeKey] = useState(0);
  const [introStep, setIntroStep] = useState<IntroStep>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const lowTriggeredRef = useRef<boolean>(false);
  const roundEndedTriggeredRef = useRef<boolean>(false);
  const lastFeedbackIdRef = useRef<number | null>(null);
  const introTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const packMeta = QUESTION_PACKS.find((p) => p.id === room.currentPrompt?.packId);

  const clearIntroTimers = () => {
    for (const timer of introTimersRef.current) clearTimeout(timer);
    introTimersRef.current = [];
  };

  const dismissIntro = () => {
    clearIntroTimers();
    setIntroStep(null);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  useEffect(() => {
    setInputValue('');
    lastTickSecondRef.current = null;
    lowTriggeredRef.current = false;
    roundEndedTriggeredRef.current = false;
    clearIntroTimers();

    const totalMs = durationSec * 1000;
    const serverNow = Date.now() + clockOffsetMs;
    const initialLeftMs = computeRemainingMs(room.roundEndsAt, durationSec, clockOffsetMs);
    setRemainingMs(initialLeftMs);

    const startedAt =
      room.roundStartedAt ?? (room.roundEndsAt ? room.roundEndsAt - totalMs : serverNow);
    const elapsedMs = Math.max(0, serverNow - startedAt);
    const introTotalMs = room.currentRound <= 1 ? 1520 : 1180;

    // Late-joiners / reconnects past the brief intro window jump straight into answering
    const shouldAnimateIntro =
      !prefersReducedMotion() && elapsedMs < introTotalMs && initialLeftMs > 4000;

    if (!shouldAnimateIntro) {
      setIntroStep(null);
      soundFX.playRoundStart();
      const cueTimer = setTimeout(() => soundFX.playCountdownBegin(), 200);
      const focusTimer = setTimeout(() => inputRef.current?.focus(), 40);
      introTimersRef.current.push(cueTimer, focusTimer);
      return () => clearIntroTimers();
    }

    if (room.currentRound <= 1) {
      // Game Starting Countdown aligned to server roundStartedAt: 3 -> 2 -> 1 -> GO!
      if (elapsedMs < 380) {
        setIntroStep('3');
        soundFX.playTick(false);
        introTimersRef.current.push(
          setTimeout(() => {
            setIntroStep('2');
            soundFX.playTick(false);
          }, 380 - elapsedMs),
          setTimeout(() => {
            setIntroStep('1');
            soundFX.playTick(false);
          }, 760 - elapsedMs),
          setTimeout(() => {
            setIntroStep('GO!');
            soundFX.playRoundStart();
            soundFX.playCountdownBegin();
          }, 1140 - elapsedMs),
          setTimeout(() => {
            setIntroStep(null);
            inputRef.current?.focus();
          }, 1520 - elapsedMs)
        );
      } else if (elapsedMs < 760) {
        setIntroStep('2');
        soundFX.playTick(false);
        introTimersRef.current.push(
          setTimeout(() => {
            setIntroStep('1');
            soundFX.playTick(false);
          }, 760 - elapsedMs),
          setTimeout(() => {
            setIntroStep('GO!');
            soundFX.playRoundStart();
            soundFX.playCountdownBegin();
          }, 1140 - elapsedMs),
          setTimeout(() => {
            setIntroStep(null);
            inputRef.current?.focus();
          }, 1520 - elapsedMs)
        );
      } else if (elapsedMs < 1140) {
        setIntroStep('1');
        soundFX.playTick(false);
        introTimersRef.current.push(
          setTimeout(() => {
            setIntroStep('GO!');
            soundFX.playRoundStart();
            soundFX.playCountdownBegin();
          }, 1140 - elapsedMs),
          setTimeout(() => {
            setIntroStep(null);
            inputRef.current?.focus();
          }, 1520 - elapsedMs)
        );
      } else {
        setIntroStep('GO!');
        soundFX.playRoundStart();
        soundFX.playCountdownBegin();
        introTimersRef.current.push(
          setTimeout(() => {
            setIntroStep(null);
            inputRef.current?.focus();
          }, 1520 - elapsedMs)
        );
      }
    } else {
      // Subsequent New Round Announcement aligned to server roundStartedAt
      setIntroStep('ROUND');
      soundFX.playRoundStart();
      if (elapsedMs < 220) {
        introTimersRef.current.push(
          setTimeout(() => {
            soundFX.playCountdownBegin();
          }, 220 - elapsedMs)
        );
      } else {
        soundFX.playCountdownBegin();
      }
      introTimersRef.current.push(
        setTimeout(() => {
          setIntroStep(null);
          inputRef.current?.focus();
        }, Math.max(0, 1180 - elapsedMs))
      );
    }

    return () => clearIntroTimers();
  }, [room.roundId, room.currentRound, room.currentPrompt?.id]);

  useEffect(() => {
    if (!room.roundEndsAt) return;
    const totalMs = durationSec * 1000;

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
        clearIntroTimers();
        setIntroStep(null);
        if (!roundEndedTriggeredRef.current) {
          roundEndedTriggeredRef.current = true;
          soundFX.playTimerEnd();
          onRoundEndTrigger?.();
        }
      }
      return totalMs;
    };

    update();
    const interval = setInterval(update, 65);
    return () => clearInterval(interval);
  }, [
    room.roundId,
    room.roundEndsAt,
    durationSec,
    clockOffsetMs,
    onTimerLowTrigger,
    onRoundEndTrigger,
  ]);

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

  const totalDurationMs = durationSec * 1000;
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isTimeUp = remainingMs <= 0;
  const isUrgent = !isTimeUp && secondsLeft <= 5;
  const introActive = introStep !== null;

  const effectiveMochiMood = isTimeUp
    ? 'shocked'
    : introStep === 'GO!'
      ? 'celebration'
      : introActive
        ? 'excited'
        : isUrgent
          ? 'nervous'
          : mochi.mood;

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
            onClick={() => {
              soundFX.playClick();
              onToggleMute();
            }}
            aria-label={muted ? t.soundMuted : t.soundOn}
            className="p-2 text-[#24114A] hover:bg-[#EFE7FF] bg-[#F7F3FF] border border-[#E2D4FF] rounded-xl transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Primary Focus: Question Card (or Intro Transition) + Transparent 3D Mochi beside it */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <section
          key={room.roundId ?? `${room.currentRound}-${room.currentPrompt?.id ?? ''}`}
          className="mochi-card lg:col-span-9 relative overflow-hidden rounded-[32px] p-6 sm:p-10 min-h-[300px] flex flex-col justify-center"
        >
          {introActive ? (
            /* Game Start (3-2-1-GO!) or Round Announcement */
            <div className="relative py-4 sm:py-6 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative inline-flex items-center justify-center">
                <ParticleBurst active={introStep === 'GO!' || introStep === 'ROUND'} variant="start" />

                {introStep === 'ROUND' ? (
                  <div className="animate-round-banner space-y-2">
                    <div className="text-xs sm:text-sm font-bold text-[#7C3AED] tracking-wide">
                      {packMeta ? packMeta.name[language] : t.roundBannerSub}
                    </div>
                    <div className="text-4xl sm:text-6xl font-extrabold font-display text-[#24114A] tabular-nums">
                      {t.roundOf} {room.currentRound} / {room.totalRounds}
                    </div>
                    <p className="text-sm font-semibold text-[#4C2A85]/80">{t.roundBannerSub}</p>
                  </div>
                ) : (
                  <div key={introStep} className="animate-countdown-pop space-y-2">
                    <div className="text-xs sm:text-sm font-bold text-[#7C3AED]">
                      {t.getReady} · {t.roundOf} {room.currentRound} / {room.totalRounds}
                    </div>
                    <div
                      className={`text-6xl sm:text-8xl font-extrabold font-display leading-none tabular-nums ${
                        introStep === 'GO!'
                          ? 'text-emerald-600'
                          : 'bg-gradient-to-br from-[#6D28D9] to-[#EC4899] bg-clip-text text-transparent'
                      }`}
                    >
                      {introStep === 'GO!' ? t.goPrompt : introStep}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={dismissIntro}
                className="text-xs font-bold text-[#5B388B]/75 hover:text-[#24114A] underline underline-offset-4 cursor-pointer"
              >
                {t.skipIntro}
              </button>
            </div>
          ) : (
            <div className="animate-question-enter space-y-6">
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

                {/* Animated Countdown Timer */}
                <div
                  className={`shrink-0 flex flex-col items-center sm:items-end justify-center px-5 py-3.5 rounded-2xl border-2 transition-colors ${
                    isTimeUp
                      ? 'animate-time-up bg-[#FFF1F5] border-rose-400 text-rose-700'
                      : isUrgent
                        ? 'animate-timer-urgent bg-[#FFF1F5] border-rose-300 text-rose-600 shadow-[0_10px_24px_-12px_rgba(244,63,94,0.4)]'
                        : 'animate-timer-pulse bg-[#F7F3FF] border-[#E2D4FF] text-[#24114A]'
                  }`}
                >
                  <div className="text-3xl sm:text-4xl font-mono font-extrabold tabular-nums leading-none flex items-center gap-1.5">
                    {isTimeUp ? (
                      <>
                        <Clock className="w-5 h-5 text-rose-600" />
                        <span>0s</span>
                      </>
                    ) : (
                      `${secondsLeft}s`
                    )}
                  </div>
                  <div className="text-xs font-bold opacity-80 mt-1">
                    {isTimeUp ? t.timesUp : t.secondsLeft}
                  </div>
                </div>
              </div>

              {/* Countdown Progress Bar */}
              <div className="w-full h-3.5 bg-[#EFE7FF] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ease-linear rounded-full ${
                    isUrgent || isTimeUp
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                      : 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7]'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {isTimeUp ? (
                /* Satisfying Time's Up Beat while waiting for Reveal payload */
                <div className="animate-time-up bg-[#FFF1F5] border-2 border-rose-200 rounded-2xl px-5 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-rose-700 font-display font-extrabold text-lg">
                    <Sparkles className="w-5 h-5 text-rose-500 shrink-0" />
                    <span>{t.timesUp}</span>
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-rose-600/85">
                    {t.tallyingAnswers}
                  </span>
                </div>
              ) : (
                /* Private Answer Input */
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
              )}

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
            </div>
          )}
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
