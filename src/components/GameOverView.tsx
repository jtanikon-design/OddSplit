import React from 'react';
import { Award, Crown, Home, RotateCcw, Split, Sparkles, Trophy, Users } from 'lucide-react';
import type { Language, RoomStateSnapshot } from '../../shared/types.ts';
import { UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';
import { AnimatedNumber, ConfettiBurst, ParticleBurst } from './TransitionEffects.tsx';

interface GameOverViewProps {
  room: RoomStateSnapshot;
  language: Language;
  mochi: MochiCompanionProps;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeaveRoom: () => void;
}

export const GameOverView: React.FC<GameOverViewProps> = ({
  room,
  language,
  mochi,
  onPlayAgain,
  onReturnToLobby,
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

  // Dramatic staggered delay: 3rd -> 2nd -> 1st Champion
  const getPodiumDelay = (rankIdx: number) => {
    if (rankIdx === 2) return 120;
    if (rankIdx === 1) return 260;
    return 420;
  };

  return (
    <main className="relative max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 pb-12 space-y-8 animate-card-enter">
      <ConfettiBurst active />

      <section className="bg-gradient-to-r from-[#F2EAFF] via-white to-[#FFF3D6] border-2 border-[#E2D4FF] rounded-[28px] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_14px_36px_-18px_rgba(109,40,217,0.2)]">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#7C3AED]">
            Room {room.code} · {room.totalRounds} Rounds Complete
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-[#24114A]">
            {t.gameOverTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {isHost ? (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onPlayAgain();
                }}
                onMouseEnter={() => soundFX.playHover()}
                className="mochi-btn-primary px-5 py-3 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.playAgain}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onReturnToLobby();
                }}
                onMouseEnter={() => soundFX.playHover()}
                className="mochi-btn-blush px-5 py-3 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>{t.returnToLobby}</span>
              </button>
            </>
          ) : (
            <span className="text-xs sm:text-sm font-bold text-[#4C2A85] bg-white/90 border-2 border-[#E2D4FF] px-4 py-2.5 rounded-2xl">
              {t.waitingHost}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onLeaveRoom();
            }}
            className="mochi-btn-soft px-5 py-3 text-sm font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="w-4 h-4 text-violet-600" />
            <span>{t.backHome}</span>
          </button>
        </div>
      </section>

      {/* Top Three Podium + Celebratory 3D Mochi beside the Champion */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {topThree.map((p, idx) => {
              const delayMs = getPodiumDelay(idx);
              return (
                <div
                  key={p.id}
                  style={{ animationDelay: `${delayMs}ms` }}
                  className={`relative animate-podium-rise rounded-[28px] p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1 ${
                    idx === 0
                      ? 'bg-gradient-to-b from-[#FEF9C3] via-white to-[#FFEAF2] border-2 border-amber-400 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.34)]'
                      : 'mochi-card'
                  }`}
                >
                  {idx === 0 && <ParticleBurst active variant="crown" />}

                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono font-extrabold ${
                        idx === 0 ? 'text-amber-700' : 'text-[#7C3AED]'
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
                      <div className="font-extrabold text-base font-display text-[#24114A] truncate">
                        {p.nickname}
                      </div>
                      <div className="text-xs font-semibold text-[#5B388B]/80 tabular-nums">
                        {p.stats.uniqueCount} unique · {p.stats.crownCount} crown
                      </div>
                    </div>
                  </div>
                  <div className="text-xl font-mono font-extrabold text-[#24114A] tabular-nums">
                    <AnimatedNumber
                      value={p.score}
                      suffix=" pts"
                      durationMs={850}
                      delayMs={delayMs + 120}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4 flex items-center justify-center">
            <MochiMascot placement="podium" {...mochi} mood="celebration" />
          </aside>
        </section>
      )}

      {/* Match Awards */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold font-display text-[#24114A]">
          {t.awardsTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white/95 border-2 border-[#A7F3D0] rounded-3xl p-5 space-y-1.5 shadow-[0_12px_28px_-16px_rgba(16,185,129,0.2)]">
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>{t.awardLoneWolf}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#24114A]">
              {loneWolf ? loneWolf.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#5B388B]/75 tabular-nums">
              {loneWolf ? `${loneWolf.stats.uniqueCount} unique answers` : ''}
            </div>
          </div>

          <div className="bg-white/95 border-2 border-[#FBCFE8] rounded-3xl p-5 space-y-1.5 shadow-[0_12px_28px_-16px_rgba(244,63,94,0.16)]">
            <div className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
              <Split className="w-4 h-4" />
              <span>{t.awardJinxMagnet}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#24114A]">
              {jinxMagnet && jinxMagnet.stats.jinxedCount > 0 ? jinxMagnet.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#5B388B]/75 tabular-nums">
              {jinxMagnet && jinxMagnet.stats.jinxedCount > 0
                ? `${jinxMagnet.stats.jinxedCount} split answers`
                : 'No splits this match'}
            </div>
          </div>

          <div className="bg-white/95 border-2 border-[#FDE68A] rounded-3xl p-5 space-y-1.5 shadow-[0_12px_28px_-16px_rgba(245,158,11,0.18)]">
            <div className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
              <Crown className="w-4 h-4" />
              <span>{t.awardWordsmith}</span>
            </div>
            <div className="text-lg font-extrabold font-display text-[#24114A]">
              {topWordsmith?.stats.bestAnswer ? topWordsmith.nickname : '—'}
            </div>
            <div className="text-xs font-medium text-[#5B388B]/75 tabular-nums">
              {topWordsmith?.stats.bestAnswer
                ? `${topWordsmith.stats.bestAnswer.word} (${topWordsmith.stats.bestAnswer.points.toLocaleString()} pts)`
                : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Full Rankings Table */}
      <section className="mochi-card rounded-[28px] p-6 space-y-3">
        <h2 className="text-lg font-extrabold font-display text-[#24114A]">
          {t.standingsTitle}
        </h2>
        <div className="divide-y divide-[#EFE7FF]">
          {ranked.map((p, idx) => (
            <div
              key={p.id}
              style={{ animationDelay: `${Math.min(idx * 60 + 250, 700)}ms` }}
              className="animate-reveal-item py-3 flex items-center justify-between gap-4 text-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 font-mono font-bold text-[#7C3AED] tabular-nums">
                  {idx + 1}.
                </span>
                <div
                  className="w-8 h-8 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0"
                  style={{ backgroundColor: p.color }}
                >
                  {p.nickname.slice(0, 2).toUpperCase()}
                </div>
                <span className="font-bold text-[#24114A] truncate">
                  {p.nickname}
                  {p.id === room.myPlayerId ? ` (${t.youTag})` : ''}
                </span>
              </div>
              <div className="flex items-center gap-6 shrink-0 tabular-nums">
                <span className="hidden sm:inline text-xs font-medium text-[#5B388B]/75">
                  {p.stats.totalAnswers} words · {p.stats.uniqueCount} unique
                </span>
                <span className="font-mono font-extrabold text-[#24114A]">
                  <AnimatedNumber value={p.score} durationMs={720} delayMs={320} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
