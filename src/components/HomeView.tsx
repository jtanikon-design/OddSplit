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
import { apiUrl, parseJsonResponse } from '../lib/endpoints.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';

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
  joining?: boolean;
  errorMsg: string | null;
  onDismissError: () => void;
  onCreateRoom: (packIds?: string[]) => void;
  onJoinRoom: (code: string) => void;
  onQuickPlay: () => void;
  onOpenDaily: () => void;
  mochi: MochiCompanionProps;
  onPlayHover: (hovering: boolean) => void;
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
  joining = false,
  errorMsg,
  onDismissError,
  onCreateRoom,
  onJoinRoom,
  onQuickPlay,
  onOpenDaily,
  mochi,
  onPlayHover,
}) => {
  const t = UI_TEXT[language];
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [failedPacks, setFailedPacks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialRoomCode) setJoinCode(initialRoomCode);
  }, [initialRoomCode]);

  const fetchPublicRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch(apiUrl('/api/rooms/public'));
      const data = await parseJsonResponse<{ rooms?: PublicRoomListing[]; error?: string }>(res);
      if (!res.ok) {
        setRoomsError(
          data?.error || `Server returned ${res.status} while loading public rooms.`
        );
        return;
      }
      if (!data) {
        setRoomsError('Public rooms endpoint did not return JSON.');
        return;
      }
      setRoomsError(null);
      setPublicRooms(data.rooms ?? []);
    } catch {
      setRoomsError('Could not reach the game server to load public rooms.');
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    fetchPublicRooms();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        fetchPublicRooms();
      }
    }, 10000);
    const onVisibility = () => {
      if (!document.hidden) fetchPublicRooms();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handleRandomizeName = () => {
    soundFX.playClick();
    const adj = RANDOM_ADJECTIVES[Math.floor(Math.random() * RANDOM_ADJECTIVES.length)];
    const noun = RANDOM_NOUNS[Math.floor(Math.random() * RANDOM_NOUNS.length)];
    onNicknameChange(`${adj}${noun}`);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length >= 3) {
      soundFX.playClick();
      onJoinRoom(joinCode.trim().toUpperCase());
    }
  };

  return (
    <main className="relative max-w-6xl mx-auto px-4 sm:px-6 py-7 md:py-10 space-y-16">
      {errorMsg && (
        <div
          role="alert"
          className="bg-[#FFF1F5] border-2 border-rose-200 text-rose-900 px-4 py-3 rounded-2xl flex items-center justify-between gap-4 shadow-xs"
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

      {/* Hero Section: Welcome Heading + Interactive Transparent 3D Mochi + Plush Play Controls */}
      <section className="space-y-6 animate-card-enter">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Clean Kicker, Language/Audio, Main Welcome Heading & Subhead */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs sm:text-sm font-bold text-[#6D28D9]">
                2–20 Players · Real-Time Word Rarity · Mochi Approved
              </div>

              {/* Language & Game Audio Controls */}
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5 bg-white/90 border-2 border-[#E6DBFF] rounded-2xl px-3 py-1.5 shadow-2xs">
                  <Globe className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                  <select
                    aria-label="Language"
                    value={language}
                    onChange={(e) => {
                      soundFX.playReadyChange(true);
                      onLanguageChange(e.target.value as Language);
                    }}
                    className="bg-transparent text-xs font-bold text-[#24114A] focus:outline-none cursor-pointer"
                  >
                    {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                      <option key={code} value={code}>
                        {LANGUAGE_LABELS[code]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-white/90 border-2 border-[#E6DBFF] rounded-2xl px-3 py-1.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? t.soundMuted : t.soundOn}
                    className="text-[#24114A] hover:text-violet-700 flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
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
                className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#24114A] font-display leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                {t.heroHeadline}
              </h1>
              <p className="text-base sm:text-lg text-[#4C2A85]/85 leading-relaxed max-w-xl">
                {t.heroSubhead}
              </p>
            </div>
          </div>

          {/* Right: 3D Mochi directly beside the main welcome heading (transparent WebGL, zero box) */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <MochiMascot placement="hero" {...mochi} />
          </div>
        </div>

        {/* Plush Play Controls Board */}
        <div className="mochi-card rounded-[28px] p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
            {/* Nickname */}
            <div className="lg:col-span-4">
              <label
                htmlFor="nickname-input"
                className="block text-xs font-bold text-[#4C2A85] mb-1.5"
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
                  className="flex-1 min-w-0 px-4 py-3 text-sm font-semibold bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-[#24114A] placeholder:text-violet-400 focus:outline-none focus:border-violet-600 focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={handleRandomizeName}
                  className="mochi-btn-soft px-3.5 py-3 text-sm font-bold rounded-2xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Dices className="w-4 h-4 text-violet-600" />
                  <span className="hidden sm:inline">{t.randomName}</span>
                </button>
              </div>
            </div>

            {/* Primary CTA: Play with Friends (Mochi reacts on hover/focus) */}
            <div className="lg:col-span-3">
              <button
                type="button"
                disabled={joining}
                onClick={() => {
                  soundFX.playClick();
                  onCreateRoom();
                }}
                onMouseEnter={() => {
                  soundFX.playHover();
                  onPlayHover(true);
                }}
                onMouseLeave={() => onPlayHover(false)}
                onFocus={() => onPlayHover(true)}
                onBlur={() => onPlayHover(false)}
                className="mochi-btn-primary w-full px-5 py-3.5 text-sm font-bold disabled:opacity-60 disabled:cursor-wait rounded-2xl flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.createRoom}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Join Room by Code */}
            <form onSubmit={handleJoinSubmit} className="lg:col-span-5 flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder={t.roomCodePlaceholder}
                aria-label={t.joinRoom}
                className="w-28 sm:flex-1 min-w-0 px-3 py-3 text-sm font-mono font-bold tracking-widest uppercase bg-[#F7F3FF] border-2 border-[#E2D4FF] rounded-2xl text-[#24114A] placeholder:text-violet-400 focus:outline-none focus:border-violet-600 focus:bg-white text-center transition-colors"
              />
              <button
                type="submit"
                disabled={joining || joinCode.trim().length < 3}
                onMouseEnter={() => soundFX.playHover()}
                className="mochi-btn-blush px-5 py-3 text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed rounded-2xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                {joining ? 'Joining...' : t.joinRoom}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={joining}
              onClick={() => {
                soundFX.playClick();
                onQuickPlay();
              }}
              onMouseEnter={() => soundFX.playHover()}
              className="px-4 py-2.5 text-sm font-bold text-[#78350F] bg-[#FFFBEB] border-2 border-[#FDE68A] hover:bg-[#FEF3C7] disabled:opacity-60 rounded-2xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-500" />
              <span>{t.quickPlay}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenDaily();
              }}
              onMouseEnter={() => soundFX.playHover()}
              className="px-4 py-2.5 text-sm font-bold text-[#065F46] bg-[#ECFDF5] border-2 border-[#A7F3D0] hover:bg-[#D1FAE5] rounded-2xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>{t.dailyChallenge}</span>
            </button>
          </div>
        </div>
      </section>

      {/* How to Play + Playful Scoring Preview */}
      <section id="how-to-play" className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch scroll-mt-20">
        <div className="lg:col-span-7 space-y-5 flex flex-col justify-between">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#24114A]">
            {t.howToTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            <div className="mochi-card rounded-3xl p-5 space-y-2.5 hover:-translate-y-0.5 transition-transform">
              <div className="w-9 h-9 rounded-2xl bg-[#F3E8FF] border border-[#DDD6FE] text-[#6D28D9] font-mono font-extrabold text-xs flex items-center justify-center">
                01
              </div>
              <h3 className="text-base font-bold font-display text-[#24114A]">
                {t.step1Title.replace(/^01\.\s*/, '')}
              </h3>
              <p className="text-sm text-[#4C2A85]/85 leading-relaxed">{t.step1Desc}</p>
            </div>
            <div className="bg-white/95 border-2 border-[#FBCFE8] rounded-3xl p-5 space-y-2.5 hover:-translate-y-0.5 transition-transform shadow-[0_12px_32px_-16px_rgba(244,63,94,0.12)]">
              <div className="w-9 h-9 rounded-2xl bg-[#FFE4EF] border border-[#FBCFE8] text-[#BE185D] font-mono font-extrabold text-xs flex items-center justify-center">
                02
              </div>
              <h3 className="text-base font-bold font-display text-[#24114A]">
                {t.step2Title.replace(/^02\.\s*/, '')}
              </h3>
              <p className="text-sm text-[#4C2A85]/85 leading-relaxed">{t.step2Desc}</p>
            </div>
            <div className="bg-white/95 border-2 border-[#FDE68A] rounded-3xl p-5 space-y-2.5 hover:-translate-y-0.5 transition-transform shadow-[0_12px_32px_-16px_rgba(245,158,11,0.14)]">
              <div className="w-9 h-9 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-[#B45309] font-mono font-extrabold text-xs flex items-center justify-center">
                03
              </div>
              <h3 className="text-base font-bold font-display text-[#24114A]">
                {t.step3Title.replace(/^03\.\s*/, '')}
              </h3>
              <p className="text-sm text-[#4C2A85]/85 leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </div>

        {/* Live Gameplay & Rarity Scoring Preview */}
        <div className="mochi-card lg:col-span-5 rounded-[28px] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#7C3AED]">{t.exampleHeader}</div>
            <h3 className="text-xl font-extrabold font-display text-[#24114A]">
              {t.examplePrompt}
            </h3>
          </div>

          <div className="divide-y divide-[#EFE7FF] border-y border-[#EFE7FF]">
            {EXAMPLE_ROWS.map((row) => (
              <div
                key={row.word}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#24114A]">{row.word}</div>
                  <div className="text-xs text-[#5B388B]/75">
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
                            : 'text-[#24114A]'
                    }`}
                  >
                    +{row.earned}
                  </div>
                  <div className="text-xs text-[#5B388B]/75">{row.status}</div>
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
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#24114A]">
            {t.packsTitle}
          </h2>
          <p className="text-sm text-[#4C2A85]/80 mt-1">{t.packsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {QUESTION_PACKS.map((pack) => {
            const count = ALL_PROMPTS.filter((p) => p.packId === pack.id).length;
            const imgFailed = failedPacks[pack.id];
            return (
              <div
                key={pack.id}
                className="mochi-card rounded-[28px] overflow-hidden flex flex-col justify-between hover:-translate-y-1 transition-transform"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-[#F3E8FF] overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={pack.imagePath}
                        alt={pack.name[language]}
                        loading="lazy"
                        decoding="async"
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
                    <div className="text-xs font-bold text-[#7C3AED] tabular-nums">
                      {count} {t.promptsCount}
                    </div>
                    <h3 className="text-lg font-extrabold font-display text-[#24114A]">
                      {pack.name[language]}
                    </h3>
                    <p className="text-sm text-[#4C2A85]/80 leading-relaxed">
                      {pack.description[language]}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onCreateRoom([pack.id]);
                    }}
                    onMouseEnter={() => soundFX.playHover()}
                    className="mochi-btn-soft w-full px-4 py-2.5 text-sm font-bold rounded-2xl whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-violet-600" />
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
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[#24114A]">
            {t.openRoomsTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              fetchPublicRooms();
            }}
            disabled={loadingRooms}
            className="mochi-btn-soft px-3.5 py-2 text-xs font-bold rounded-2xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-violet-600 ${loadingRooms ? 'animate-spin' : ''}`} />
            <span>{t.refreshRooms}</span>
          </button>
        </div>

        {roomsError ? (
          <div className="mochi-card rounded-3xl p-6 text-sm font-semibold text-rose-700 bg-[#FFF1F5] border-rose-200">
            {roomsError}
          </div>
        ) : publicRooms.length === 0 ? (
          <div className="mochi-card rounded-3xl p-6 text-sm font-medium text-[#4C2A85]/80">
            {t.openRoomsEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicRooms.map((r) => (
              <div
                key={r.code}
                className="mochi-card rounded-3xl p-4 flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-transform"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#24114A]">{r.code}</span>
                    <span className="text-xs text-[#5B388B]/75 truncate">
                      · {r.hostName}
                    </span>
                  </div>
                  <div className="text-xs text-[#5B388B]/80 mt-1 flex items-center gap-2 tabular-nums">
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
                  disabled={joining}
                  onClick={() => {
                    soundFX.playClick();
                    onJoinRoom(r.code);
                  }}
                  onMouseEnter={() => soundFX.playHover()}
                  className="mochi-btn-primary px-4 py-2 text-xs font-bold disabled:opacity-55 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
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
