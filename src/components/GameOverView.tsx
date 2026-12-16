import React from 'react';
import { Award, Crown, RotateCcw, Split, Sparkles, Trophy } from 'lucide-react';
import type { Language, RoomStateSnapshot } from '../../shared/types.ts';
import { UI_TEXT } from '../lib/i18n.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';

interface GameOverViewProps {
  room: RoomStateSnapshot;
  language: Language;
  mochi: MochiCompanionProps;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

export const GameOverView: React.FC<GameOverViewProps> = ({
  room,
  language,
  mochi,
  onPlayAgain,
  onLeaveRoom,
}) => {
  const t = UI_TEXT[language];
  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);

  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const topThree = ranked.slice(0, 3);

  const loneWolf = [...ranked].sort((a, b) => b.stats.uniqueCount - a.stats.uniqueCount)[0];
  const jinxMagnet = [...ranked].sort((a, b) => b.stats.jinxedCount - a.stats.jinxedCount)[0];
  const topWordsmith = [...ranked].sort(
    (a, b) => (b.stats.bestAnswer?.points ?? 0) - (a.stats.bestAnswer?.points ?? 0)
  )[0];

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 pb-12 space-y-8 animate-card-enter">
      <section className="bg-gradient-to-r from-[#EDE9FE] via-white to-[#FEF3C7]/70 border border-violet-200 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="text-xs font-bold text-violet-700">
            Room {room.code} · {room.totalRounds} Rounds Complete
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-[#1E103C]">
            {t.gameOverTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isHost && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-2xl flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-violet-600/20"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t.playAgain}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLeaveRoom}
            className="px-5 py-3 text-sm font-bold text-[#2E1065] bg-white hover:bg-violet-50 border border-violet-200 rounded-2xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.backHome}
          </button>
        </div>
      </section>

      {/* Top Three Podium + Celebratory 3D Mochi beside the Champion */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {topThree.map((p, idx) => (
              <div
                key={p.id}
                className={`rounded-3xl p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1 ${
                  idx === 0
                    ? 'bg-gradient-to-b from-[#FEF9C3] via-white to-[#FCE7F3]/50 border-2 border-amber-400 shadow-md'
                    : 'bg-white/95 border border-violet-200 shadow-xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-mono font-extrabold ${
                      idx === 0 ? 'text-amber-700' : 'text-violet-600'
                    }`}
                  >
                    #{idx + 1} {idx === 0 ? '· Champion' : ''}
                  </span>
                  {idx === 0 ? (
                    <Trophy className="w-6 h-6 text-amber-500" />
                  ) : (
                    <Award className="w-5 h-5 text-violet-400" />
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: p.color }}
                  >
                    {p.nickname.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-base font-display text-[#1E103C] truncate">
                      {p.nickname}
                    </div>
                    <div className="text-xs font-semibold text-[#4C1D95]/75 tabular-nums">
                      {p.stats.uniqueCount} unique · {p.stats.crownCount} crown
                    </div>
                  </div>
                </div>
                <div className="text-xl font-mono font-extrabold text-[#2E1065] tabular-nums">
                  {p.score.toLocaleString()} pts
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 flex items-center justify-center">
            <MochiMascot placement="podium" {...mochi} />
          </aside>
        </section>
      )}

      {/* Match Awards */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold font-display text-[#1E103C]">
          {t.awardsTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white/95 border border-emerald-200 rounded-2xl p-5 space-y-1.5 shadow-xs">
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>{t.awardLoneWolf}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#1E103C]">
              {loneWolf ? loneWolf.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#4C1D95]/70 tabular-nums">
              {loneWolf ? `${loneWolf.stats.uniqueCount} unique answers` : ''}
            </div>
          </div>

          <div className="bg-white/95 border border-rose-200 rounded-2xl p-5 space-y-1.5 shadow-xs">
            <div className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
              <Split className="w-4 h-4" />
              <span>{t.awardJinxMagnet}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#1E103C]">
              {jinxMagnet && jinxMagnet.stats.jinxedCount > 0 ? jinxMagnet.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#4C1D95]/70 tabular-nums">
              {jinxMagnet && jinxMagnet.stats.jinxedCount > 0
                ? `${jinxMagnet.stats.jinxedCount} split answers`
                : 'No splits this match'}
            </div>
          </div>

          <div className="bg-white/95 border border-amber-200 rounded-2xl p-5 space-y-1.5 shadow-xs">
            <div className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>{t.awardWordsmith}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#1E103C]">
              {topWordsmith?.stats.bestAnswer ? topWordsmith.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#4C1D95]/70 tabular-nums">
              {topWordsmith?.stats.bestAnswer
                ? `${topWordsmith.stats.bestAnswer.word} (${topWordsmith.stats.bestAnswer.points.toLocaleString()} pts)`
                : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Full Rankings Table */}
      <section className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-3 shadow-xs">
        <h2 className="text-lg font-extrabold font-display text-[#1E103C]">
          {t.standingsTitle}
        </h2>
        <div className="divide-y divide-violet-100">
          {ranked.map((p, idx) => (
            <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 font-mono font-bold text-violet-500 tabular-nums">
                  {idx + 1}.
                </span>
                <div
                  className="w-8 h-8 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                  style={{ backgroundColor: p.color }}
                >
                  {p.nickname.slice(0, 2).toUpperCase()}
                </div>
                <span className="font-bold text-[#1E103C] truncate">
                  {p.nickname}
                  {p.id === room.myPlayerId ? ` (${t.youTag})` : ''}
                </span>
              </div>
              <div className="flex items-center gap-6 shrink-0 tabular-nums">
                <span className="hidden sm:inline text-xs font-medium text-[#4C1D95]/75">
                  {p.stats.totalAnswers} words · {p.stats.uniqueCount} unique
                </span>
                <span className="font-mono font-extrabold text-[#2E1065]">
                  {p.score.toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
