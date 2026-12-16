import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Dices,
  Globe,
  RefreshCw,
  Shuffle,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ALL_PROMPTS, QUESTION_PACKS } from '../../shared/questions.ts';
import type { Language, PublicRoomListing } from '../../shared/types.ts';
import { LANGUAGE_LABELS, UI_TEXT } from '../lib/i18n.ts';
import type { MochiMood } from '../lib/mochiDialogue.ts';
import { MochiMascot } from './mochi/MochiMascot.tsx';

interface HomeViewProps {
  nickname: string;
  onNicknameChange: (name: string) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  muted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolumeChange: (val: number) => void;
  initialRoomCode: string;
  errorMsg: string | null;
  onDismissError: () => void;
  onCreateRoom: (packIds?: string[]) => void;
  onJoinRoom: (code: string) => void;
  onQuickPlay: () => void;
  onOpenDaily: () => void;
  mochiMood: MochiMood;
  mochiLine: string;
  mochiLineKey: number;
  mochiHidden: boolean;
  mochiEco: boolean;
  onToggleMochiHidden: () => void;
  onToggleMochiEco: () => void;
  onClickMochi: () => void;
}

const RANDOM_ADJECTIVES = ['Clever', 'Swift', 'Witty', 'Bold', 'Rare', 'Sharp', 'Lucky', 'Cosmic'];
const RANDOM_NOUNS = ['Fox', 'Owl', 'Lynx', 'Spark', 'Finch', 'Comet', 'Otter', 'Mochi'];

const EXAMPLE_ROWS = [
  { word: 'Apple', tier: 'Common', base: '1,000', status: 'Unique', earned: '1,000', tone: 'neutral' as const },
  { word: 'Mango', tier: 'Uncommon', base: '2,000', status: '3-Way Jinx', earned: '667', tone: 'jinx' as const },
  { word: 'Fig', tier: 'Rare', base: '3,500', status: 'Unique', earned: '3,500', tone: 'unique' as const },
  { word: 'Lychee', tier: 'Epic', base: '5,500', status: 'Unique', earned: '5,500', tone: 'unique' as const },
  { word: 'Rambutan', tier: 'Mythic', base: '8,000', status: 'Unique + Crown', earned: '9,500', tone: 'crown' as const },
];

export const HomeView: React.FC<HomeViewProps> = ({
  nickname,
  onNicknameChange,
  language,
  onLanguageChange,
  muted,
  volume,
  onToggleMute,
  onVolumeChange,
  initialRoomCode,
  errorMsg,
  onDismissError,
  onCreateRoom,
  onJoinRoom,
  onQuickPlay,
  onOpenDaily,
  mochiMood,
  mochiLine,
  mochiLineKey,
  mochiHidden,
  mochiEco,
  onToggleMochiHidden,
  onToggleMochiEco,
  onClickMochi,
}) => {
  const t = UI_TEXT[language];
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [failedPacks, setFailedPacks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialRoomCode) setJoinCode(initialRoomCode);
  }, [initialRoomCode]);

  const fetchPublicRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms/public');
      if (res.ok) {
        const data = (await res.json()) as { rooms: PublicRoomListing[] };
        setPublicRooms(data.rooms ?? []);
      }
    } catch {
      // ignore network fetch errors
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    fetchPublicRooms();
    const timer = setInterval(fetchPublicRooms, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleRandomizeName = () => {
    const adj = RANDOM_ADJECTIVES[Math.floor(Math.random() * RANDOM_ADJECTIVES.length)];
    const noun = RANDOM_NOUNS[Math.floor(Math.random() * RANDOM_NOUNS.length)];
    onNicknameChange(`${adj}${noun}`);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length >= 3) {
      onJoinRoom(joinCode.trim().toUpperCase());
    }
  };

  return (
    <main className="relative max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-16">
      {/* Subtle Decorative Floating Elements (non-blocking) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden -z-10"
      >
        <div className="animate-float-slow absolute top-24 left-[6%] w-16 h-16 rounded-2xl bg-violet-200/45 rotate-12" />
        <div className="animate-float-slow absolute top-48 right-[7%] w-12 h-12 rounded-full bg-rose-200/45" />
        <div className="animate-float-slow absolute bottom-24 left-[12%] w-10 h-10 rounded-xl bg-amber-200/50 -rotate-12" />
        <div className="animate-float-slow absolute bottom-32 right-[14%] w-14 h-14 rounded-2xl bg-emerald-200/40 rotate-6" />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-900 px-4 py-3 rounded-2xl flex items-center justify-between gap-4 shadow-xs"
        >
          <span className="text-sm font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-bold text-rose-700 hover:text-rose-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Section: Heading + Controls on Left, 3D Mochi Floating Stage on Right */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch animate-card-enter">
        <div className="lg:col-span-7 bg-white/90 backdrop-blur-sm border border-violet-200/80 rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_14px_40px_-14px_rgba(109,40,217,0.16)]">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {!emblemFailed ? (
                  <img
                    src="/src/assets/images/oddsplit_emblem_1797396165270.jpg"
                    alt="OddSplit emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setEmblemFailed(true)}
                    className="w-12 h-12 rounded-2xl object-cover border border-violet-200 shrink-0 shadow-xs"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-violet-600 text-white font-display font-extrabold text-xl flex items-center justify-center shrink-0">
                    OS
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold text-violet-700">
                    2–20 Players · Real-Time Word Rarity
                  </div>
                  <div className="text-lg font-extrabold font-display text-[#2E1065]">
                    OddSplit Party
                  </div>
                </div>
              </div>

              {/* Language & Game Audio Controls */}
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5 bg-violet-50 border border-violet-200/70 rounded-xl px-2.5 py-1.5">
                  <Globe className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                  <select
                    aria-label="Language"
                    value={language}
                    onChange={(e) => onLanguageChange(e.target.value as Language)}
                    className="bg-transparent text-xs font-bold text-[#2E1065] focus:outline-none cursor-pointer"
                  >
                    {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                      <option key={code} value={code}>
                        {LANGUAGE_LABELS[code]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-violet-50 border border-violet-200/70 rounded-xl px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? t.soundMuted : t.soundOn}
                    className="text-[#2E1065] hover:text-violet-700 flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="w-4 h-4 text-rose-500" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-violet-600" />
                    )}
                    <span className="hidden sm:inline">{muted ? t.soundMuted : t.soundOn}</span>
                  </button>
                  {!muted && (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(volume * 100)}
                      onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
                      aria-label="Game SFX volume"
                      className="w-14 accent-violet-600 cursor-pointer"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h1
                className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1E103C] font-display leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                {t.heroHeadline}
              </h1>
              <p className="text-base text-[#3B2667]/85 leading-relaxed max-w-xl">
                {t.heroSubhead}
              </p>
            </div>
          </div>

          {/* Nickname & Room Actions */}
          <div className="space-y-4 pt-3 border-t border-violet-100">
            <div>
              <label
                htmlFor="nickname-input"
                className="block text-xs font-bold text-[#4C1D95] mb-1.5"
              >
                {t.nicknameLabel}
              </label>
              <div className="flex gap-2">
                <input
                  id="nickname-input"
                  type="text"
                  maxLength={20}
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder={t.nicknamePlaceholder}
                  className="flex-1 min-w-0 px-4 py-2.5 text-sm font-semibold bg-violet-50/60 border border-violet-200 rounded-xl text-[#1E103C] placeholder:text-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={handleRandomizeName}
                  className="px-3.5 py-2.5 text-sm font-semibold text-[#2E1065] bg-violet-100/80 hover:bg-violet-200/80 rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Dices className="w-4 h-4 text-violet-700" />
                  <span>{t.randomName}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onCreateRoom()}
                className="px-5 py-3.5 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 active:scale-[0.99] rounded-2xl flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-violet-600/20"
              >
                <span>{t.createRoom}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <form onSubmit={handleJoinSubmit} className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t.roomCodePlaceholder}
                  aria-label={t.joinRoom}
                  className="w-28 sm:flex-1 min-w-0 px-3 py-2.5 text-sm font-mono font-bold tracking-widest uppercase bg-violet-50/60 border border-violet-200 rounded-2xl text-[#1E103C] placeholder:text-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white text-center"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 3}
                  className="px-4 py-2.5 text-sm font-bold text-[#2E1065] bg-rose-100 hover:bg-rose-200/80 disabled:opacity-45 disabled:cursor-not-allowed rounded-2xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.joinRoom}
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onQuickPlay}
                className="px-4 py-2.5 text-sm font-bold text-[#2E1065] bg-amber-50 border border-amber-200 hover:bg-amber-100/80 rounded-2xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-amber-600" />
                <span>{t.quickPlay}</span>
              </button>

              <button
                type="button"
                onClick={onOpenDaily}
                className="px-4 py-2.5 text-sm font-bold text-[#2E1065] bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 rounded-2xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>{t.dailyChallenge}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive 3D Mochi Hero Stage */}
        <div className="lg:col-span-5 flex flex-col">
          <MochiMascot
            variant="hero"
            mood={mochiMood}
            line={mochiLine}
            lineKey={mochiLineKey}
            language={language}
            hidden={mochiHidden}
            ecoMode={mochiEco}
            onToggleHidden={onToggleMochiHidden}
            onToggleEco={onToggleMochiEco}
            onClickMascot={onClickMochi}
          />
        </div>
      </section>

      {/* How to Play + Playful Scoring Preview */}
      <section id="how-to-play" className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch scroll-mt-20">
        <div className="lg:col-span-7 space-y-5 flex flex-col justify-between">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1E103C]">
            {t.howToTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div className="bg-white/90 border border-violet-200/80 rounded-2xl p-5 space-y-2 hover:-translate-y-0.5 transition-transform shadow-xs">
              <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 font-mono font-bold text-xs flex items-center justify-center">
                01
              </div>
              <h3 className="text-base font-bold font-display text-[#1E103C]">{t.step1Title.replace(/^01\.\s*/, '')}</h3>
              <p className="text-sm text-[#3B2667]/85 leading-relaxed">{t.step1Desc}</p>
            </div>
            <div className="bg-white/90 border border-rose-200/80 rounded-2xl p-5 space-y-2 hover:-translate-y-0.5 transition-transform shadow-xs">
              <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 font-mono font-bold text-xs flex items-center justify-center">
                02
              </div>
              <h3 className="text-base font-bold font-display text-[#1E103C]">{t.step2Title.replace(/^02\.\s*/, '')}</h3>
              <p className="text-sm text-[#3B2667]/85 leading-relaxed">{t.step2Desc}</p>
            </div>
            <div className="bg-white/90 border border-emerald-200/80 rounded-2xl p-5 space-y-2 hover:-translate-y-0.5 transition-transform shadow-xs">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 font-mono font-bold text-xs flex items-center justify-center">
                03
              </div>
              <h3 className="text-base font-bold font-display text-[#1E103C]">{t.step3Title.replace(/^03\.\s*/, '')}</h3>
              <p className="text-sm text-[#3B2667]/85 leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </div>

        {/* Live Gameplay & Rarity Scoring Preview */}
        <div className="lg:col-span-5 bg-white/90 border border-violet-200/80 rounded-3xl p-6 flex flex-col justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="text-xs font-bold text-violet-700">{t.exampleHeader}</div>
            <h3 className="text-xl font-extrabold font-display text-[#1E103C]">
              {t.examplePrompt}
            </h3>
          </div>

          <div className="divide-y divide-violet-100 border-y border-violet-100">
            {EXAMPLE_ROWS.map((row) => (
              <div
                key={row.word}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#1E103C]">{row.word}</div>
                  <div className="text-xs text-[#4C1D95]/70">
                    {row.tier} · {row.base} base
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-mono font-bold tabular-nums ${
                      row.tone === 'jinx'
                        ? 'text-rose-600'
                        : row.tone === 'crown'
                          ? 'text-amber-600'
                          : row.tone === 'unique'
                            ? 'text-emerald-600'
                            : 'text-[#2E1065]'
                    }`}
                  >
                    +{row.earned}
                  </div>
                  <div className="text-xs text-[#4C1D95]/70">{row.status}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1 text-xs font-semibold">
            <p className="text-rose-600">{t.exampleJinxNote}</p>
            <p className="text-amber-700">{t.exampleCrownNote}</p>
          </div>
        </div>
      </section>

      {/* Available Question Packs */}
      <section id="question-packs" className="space-y-5 scroll-mt-20">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1E103C]">
            {t.packsTitle}
          </h2>
          <p className="text-sm text-[#3B2667]/80 mt-1">{t.packsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {QUESTION_PACKS.map((pack) => {
            const count = ALL_PROMPTS.filter((p) => p.packId === pack.id).length;
            const imgFailed = failedPacks[pack.id];
            return (
              <div
                key={pack.id}
                className="bg-white/95 border border-violet-200/80 rounded-3xl overflow-hidden flex flex-col justify-between hover:-translate-y-1 transition-transform shadow-xs"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-violet-100 overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={pack.imagePath}
                        alt={pack.name[language]}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedPacks((prev) => ({ ...prev, [pack.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center text-white font-display font-bold text-lg p-4 text-center"
                        style={{ backgroundColor: pack.accentColor }}
                      >
                        {pack.name[language]}
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="text-xs font-bold text-violet-600 tabular-nums">
                      {count} {t.promptsCount}
                    </div>
                    <h3 className="text-lg font-extrabold font-display text-[#1E103C]">
                      {pack.name[language]}
                    </h3>
                    <p className="text-sm text-[#3B2667]/80 leading-relaxed">
                      {pack.description[language]}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => onCreateRoom([pack.id])}
                    className="w-full px-4 py-2.5 text-sm font-bold text-[#2E1065] bg-violet-100/80 hover:bg-violet-600 hover:text-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>{t.hostWithPack}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Open Public Rooms */}
      <section id="open-rooms" className="space-y-4 scroll-mt-20">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#1E103C]">
            {t.openRoomsTitle}
          </h2>
          <button
            type="button"
            onClick={fetchPublicRooms}
            disabled={loadingRooms}
            className="px-3.5 py-2 text-xs font-bold text-[#2E1065] bg-white border border-violet-200 hover:bg-violet-50 rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
            <span>{t.refreshRooms}</span>
          </button>
        </div>

        {publicRooms.length === 0 ? (
          <div className="bg-white/90 border border-violet-200/80 rounded-2xl p-6 text-sm font-medium text-[#3B2667]/80">
            {t.openRoomsEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicRooms.map((r) => (
              <div
                key={r.code}
                className="bg-white/95 border border-violet-200/80 rounded-2xl p-4 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#2E1065]">{r.code}</span>
                    <span className="text-xs text-[#4C1D95]/70 truncate">
                      · {r.hostName}
                    </span>
                  </div>
                  <div className="text-xs text-[#4C1D95]/75 mt-1 flex items-center gap-2 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-violet-600" />
                    <span>
                      {r.playerCount}/{r.maxPlayers}
                    </span>
                    <span>·</span>
                    <span>{r.phase === 'LOBBY' ? 'In Lobby' : 'In Progress'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJoinRoom(r.code)}
                  className="px-4 py-2 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.joinBtn}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};
