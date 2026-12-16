import React, { useEffect } from 'react';
import { ArrowRight, Crown, Gem, Split, Sparkles } from 'lucide-react';
import type { Language, RarityTier, RoomStateSnapshot } from '../../shared/types.ts';
import { TIER_LABELS, UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';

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

  useEffect(() => {
    if (!reveal) return;
    const hasCrown = reveal.answers.some((a) => a.isApexUnique);
    if (hasCrown) {
      soundFX.playCrown();
    } else {
      soundFX.playReveal();
    }
  }, [reveal?.roundNumber]);

  if (!reveal) return null;

  const sortedPlayers = [...room.players].sort((a, b) => b.score - a.score);
  const isLastRound = reveal.roundNumber >= reveal.totalRounds;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-6 animate-card-enter">
      {/* Header Banner */}
      <section className="bg-gradient-to-r from-[#EDE9FE] via-white to-[#FEF3C7]/60 border border-violet-200 rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="text-xs font-bold text-violet-700 tabular-nums">
            {t.revealTitle} · {t.roundOf} {reveal.roundNumber} / {reveal.totalRounds}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1E103C]">
            {reveal.promptTitle[promptLang]}
          </h1>
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={onNextRound}
            className="px-6 py-3.5 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-2xl flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-violet-600/20"
          >
            <span>{isLastRound ? t.finalResults : t.nextRound}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="text-sm font-bold text-violet-900 bg-white/90 border border-violet-200 px-4 py-2.5 rounded-2xl">
            {t.waitingHost}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submitted Answers Breakdown */}
        <section className="lg:col-span-7 space-y-4 order-2 lg:order-1">
          <div className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-4 shadow-xs">
            <h2 className="text-lg font-extrabold font-display text-[#1E103C]">
              All Submitted Answers ({reveal.answers.length})
            </h2>

            {reveal.answers.length === 0 ? (
              <p className="text-sm text-[#4C1D95]/70 py-4">
                No valid answers were submitted this round.
              </p>
            ) : (
              <div className="divide-y divide-violet-100">
                {reveal.answers.map((ans, idx) => {
                  const mine = ans.playerIds.includes(room.myPlayerId);
                  return (
                    <div
                      key={ans.canonical}
                      style={{ animationDelay: `${Math.min(idx * 65, 500)}ms` }}
                      className={`animate-card-enter py-3.5 px-3.5 -mx-3.5 rounded-2xl flex items-start justify-between gap-4 ${
                        ans.isApexUnique
                          ? 'bg-amber-50/90'
                          : ans.isJinxed
                            ? 'bg-rose-50/50'
                            : mine
                              ? 'bg-violet-50/70'
                              : ''
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-[#1E103C]">
                            {ans.displayWord}
                          </span>
                          <span
                            className={`text-xs font-bold ${TIER_TEXT_COLOR[ans.tier]}`}
                          >
                            · {TIER_LABELS[language][ans.tier]}
                          </span>
                          {ans.isApexUnique && (
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700">
                              <Crown className="w-3.5 h-3.5 text-amber-500" />
                              <span>{t.apexCrownLabel}</span>
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[#4C1D95]/80 flex flex-wrap items-center gap-1.5">
                          {ans.isJinxed ? (
                            <span className="inline-flex items-center gap-1 font-extrabold text-rose-600">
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
                          +{(ans.splitPoints + ans.apexBonus).toLocaleString()}
                        </div>
                        <div className="text-xs font-mono text-[#4C1D95]/70 tabular-nums">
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
          {reveal.missedGems.length > 0 && (
            <div className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-3 shadow-xs">
              <h3 className="text-sm font-extrabold font-display text-[#1E103C] flex items-center gap-2">
                <Gem className="w-4 h-4 text-amber-500" />
                <span>{t.missedGemsTitle}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {reveal.missedGems.map((gem) => (
                  <div
                    key={gem.word}
                    className="p-3.5 bg-violet-50/70 border border-violet-200/70 rounded-2xl"
                  >
                    <div className="font-extrabold text-sm text-[#1E103C]">{gem.word}</div>
                    <div className="text-xs text-violet-700 font-mono font-semibold tabular-nums mt-0.5">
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

          <section className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-4 shadow-xs">
            <h2 className="text-lg font-extrabold font-display text-[#1E103C]">
              {t.standingsTitle}
            </h2>
            <div className="divide-y divide-violet-100">
              {sortedPlayers.map((p, idx) => {
                const roundPts = reveal.playerRoundScores[p.id]?.total ?? 0;
                return (
                  <div
                    key={p.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-xs font-mono font-bold text-violet-500 tabular-nums">
                        {idx + 1}.
                      </span>
                      <div
                        className="w-9 h-9 rounded-2xl text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0"
                        style={{ backgroundColor: p.color }}
                      >
                        {p.nickname.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1E103C] truncate">
                          {p.nickname}
                          {p.id === room.myPlayerId ? ` (${t.youTag})` : ''}
                        </div>
                        <div className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                          +{roundPts.toLocaleString()} this round
                        </div>
                      </div>
                    </div>

                    <div className="font-mono font-bold text-base text-[#2E1065] tabular-nums shrink-0">
                      {p.score.toLocaleString()}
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
