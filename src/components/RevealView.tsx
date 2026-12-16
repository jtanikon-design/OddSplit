import React, { useEffect, useState } from 'react';
import { ArrowRight, Crown, Gem, Split, Sparkles } from 'lucide-react';
import type { Language, RarityTier, RoomStateSnapshot } from '../../shared/types.ts';
import { TIER_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';
import { AnimatedNumber, ParticleBurst, prefersReducedMotion } from './TransitionEffects.tsx';

interface RevealViewProps {
  room: RoomStateSnapshot;
  language: Language;
  mochi: MochiCompanionProps;
  onNextRound: () => void;
}

const TIER_TEXT_COLOR: Record<RarityTier, string> = {
  common: 'text-[#4C1D95]/75',
  uncommon: 'text-violet-700',
  rare: 'text-emerald-700',
  epic: 'text-amber-700',
  mythic: 'text-rose-600',
};

export const RevealView: React.FC<RevealViewProps> = ({
  room,
  language,
  mochi,
  onNextRound,
}) => {
  const t = UI_TEXT[language];
  const reveal = room.reveal;
  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const promptLang = room.settings.language || language;
  const [revealReady, setRevealReady] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (!reveal) return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (prefersReducedMotion()) {
      setRevealReady(true);
    } else {
      setRevealReady(false);
      timers.push(setTimeout(() => setRevealReady(true), 360));
    }

    soundFX.playReveal();

    const hasJinx = reveal.answers.some((a) => a.isJinxed);
    const hasRare = reveal.answers.some(
      (a) => !a.isJinxed && (a.tier === 'mythic' || a.tier === 'epic')
    );
    const hasCrown = reveal.answers.some((a) => a.isApexUnique);

    const myTotal = reveal.playerRoundScores[room.myPlayerId]?.total ?? 0;
    const maxRoundScore = Math.max(
      0,
      ...Object.values(reveal.playerRoundScores).map((s) => s?.total ?? 0)
    );
    const wonRound = myTotal > 0 && myTotal === maxRoundScore && room.players.length > 1;

    if (hasJinx) {
      timers.push(
        setTimeout(() => {
          soundFX.playMatchingAnswers();
          soundFX.playJinxDetected();
        }, 460)
      );
    }

    if (hasRare) {
      timers.push(
        setTimeout(() => {
          soundFX.playRareAnswer();
        }, hasJinx ? 700 : 420)
      );
    } else if (hasCrown) {
      timers.push(
        setTimeout(() => {
          soundFX.playCrown();
        }, hasJinx ? 700 : 420)
      );
    }

    if (wonRound) {
      timers.push(
        setTimeout(() => {
          soundFX.playRoundWin();
        }, 900)
      );
    }

    return () => {
      for (const id of timers) clearTimeout(id);
    };
  }, [reveal?.roundNumber]);

  if (!reveal) return null;

  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const isLastRound = reveal.roundNumber >= reveal.totalRounds;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-6 animate-card-enter">
      {/* Header Banner */}
      <section className="bg-gradient-to-r from-[#F2EAFF] via-white to-[#FFF3D6] border-2 border-[#E2D4FF] rounded-[28px] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_14px_36px_-18px_rgba(109,40,217,0.2)]">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#7C3AED] tabular-nums">
            {t.revealTitle} · {t.roundOf} {reveal.roundNumber} / {reveal.totalRounds}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-[#24114A]">
            {reveal.promptTitle[promptLang]}
          </h1>
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onNextRound();
            }}
            onMouseEnter={() => soundFX.playHover()}
            className="mochi-btn-primary px-6 py-3.5 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isLastRound ? t.finalResults : t.nextRound}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="text-sm font-bold text-[#4C2A85] bg-white/95 border-2 border-[#E2D4FF] px-4 py-2.5 rounded-2xl">
            {t.waitingHost}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submitted Answers Breakdown */}
        <section className="lg:col-span-7 space-y-4 order-2 lg:order-1">
          <div className="mochi-card rounded-[28px] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold font-display text-[#24114A]">
                All Submitted Answers ({reveal.answers.length})
              </h2>
              {!revealReady && (
                <span className="text-xs font-bold text-[#7C3AED] animate-pulse">
                  {t.revealingCue}
                </span>
              )}
            </div>

            {!revealReady ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-center">
                <Sparkles className="w-6 h-6 text-violet-500 animate-spin" />
                <p className="text-sm font-bold text-[#4C2A85]">{t.revealingCue}</p>
              </div>
            ) : reveal.answers.length === 0 ? (
              <p className="text-sm text-[#5B388B]/75 py-4">
                No valid answers were submitted this round.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE7FF]">
                {reveal.answers.map((ans, idx) => {
                  const mine = ans.playerIds.includes(room.myPlayerId);
                  const staggerMs = Math.min(idx * 95, 665);
                  const earned = ans.splitPoints + ans.apexBonus;
                  return (
                    <div
                      key={ans.canonical}
                      style={{ animationDelay: `${staggerMs}ms` }}
                      className={`relative animate-reveal-item py-3.5 px-3.5 -mx-3.5 rounded-2xl flex items-start justify-between gap-4 ${
                        ans.isApexUnique
                          ? 'bg-[#FFF9DB]'
                          : ans.isJinxed
                            ? 'bg-[#FFF1F5]'
                            : mine
                              ? 'bg-[#F5F0FF]'
                              : ''
                      }`}
                    >
                      {ans.isApexUnique && <ParticleBurst active variant="crown" />}

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-[#24114A]">
                            {ans.displayWord}
                          </span>
                          <span className={`text-xs font-bold ${TIER_TEXT_COLOR[ans.tier]}`}>
                            · {TIER_LABELS[language][ans.tier]}
                          </span>
                          {ans.isApexUnique && (
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700">
                              <Crown className="w-3.5 h-3.5 text-amber-500" />
                              <span>{t.apexCrownLabel}</span>
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[#4C2A85]/85 flex flex-wrap items-center gap-1.5">
                          {ans.isJinxed ? (
                            <span
                              style={{ animationDelay: `${staggerMs + 140}ms` }}
                              className="animate-jinx-flash inline-flex items-center gap-1 font-extrabold text-rose-600"
                            >
                              <Split className="w-3.5 h-3.5" />
                              <span>
                                {ans.playerNames.length}x {t.jinxSplitLabel}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{t.uniqueLabel}</span>
                            </span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-medium">{ans.playerNames.join(', ')}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-base font-mono font-bold tabular-nums ${
                            ans.isJinxed
                              ? 'text-rose-600'
                              : ans.isApexUnique
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          <AnimatedNumber
                            value={earned}
                            prefix="+"
                            durationMs={460}
                            delayMs={staggerMs}
                          />
                        </div>
                        <div className="text-xs font-mono text-[#5B388B]/75 tabular-nums">
                          {ans.isJinxed
                            ? `${ans.basePoints.toLocaleString()} ÷ ${ans.playerIds.length}`
                            : ans.isApexUnique
                              ? `${ans.basePoints.toLocaleString()} + ${ans.apexBonus.toLocaleString()}`
                              : `${ans.basePoints.toLocaleString()} base`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Missed Gems */}
          {revealReady && reveal.missedGems.length > 0 && (
            <div className="mochi-card animate-card-enter rounded-[28px] p-6 space-y-3">
              <h3 className="text-sm font-extrabold font-display text-[#24114A] flex items-center gap-2">
                <Gem className="w-4 h-4 text-amber-500" />
                <span>{t.missedGemsTitle}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {reveal.missedGems.map((gem) => (
                  <div
                    key={gem.word}
                    className="p-3.5 bg-[#F7F3FF] border-2 border-[#E6DBFF] rounded-2xl"
                  >
                    <div className="font-extrabold text-sm text-[#24114A]">{gem.word}</div>
                    <div className="text-xs text-[#7C3AED] font-mono font-semibold tabular-nums mt-0.5">
                      {TIER_LABELS[language][gem.tier]} · {gem.basePoints.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Mochi Reaction + Leaderboard */}
        <div className="lg:col-span-5 space-y-5 order-1 lg:order-2">
          <div className="flex justify-center">
            <MochiMascot placement="reveal" {...mochi} />
          </div>

          <section className="mochi-card rounded-[28px] p-6 space-y-4">
            <h2 className="text-lg font-extrabold font-display text-[#24114A]">
              {t.standingsTitle}
            </h2>
            <div className="divide-y divide-[#EFE7FF]">
              {sortedPlayers.map((p, idx) => {
                const roundPts = reveal.playerRoundScores[p.id]?.total ?? 0;
                return (
                  <div
                    key={p.id}
                    style={{ animationDelay: `${Math.min(idx * 75, 450)}ms` }}
                    className="animate-reveal-item py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-xs font-mono font-bold text-[#7C3AED] tabular-nums">
                        {idx + 1}.
                      </span>
                      <div
                        className="w-9 h-9 rounded-2xl text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0"
                        style={{ backgroundColor: p.color }}
                      >
                        {p.nickname.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#24114A] truncate">
                          {p.nickname}
                          {p.id === room.myPlayerId ? ` (${t.youTag})` : ''}
                        </div>
                        <div className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                          +<AnimatedNumber value={roundPts} durationMs={520} delayMs={180} /> this round
                        </div>
                      </div>
                    </div>

                    <div className="font-mono font-bold text-base text-[#24114A] tabular-nums shrink-0">
                      <AnimatedNumber value={p.score} durationMs={640} delayMs={180} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
