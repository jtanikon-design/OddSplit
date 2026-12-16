import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  Play,
  ShieldAlert,
  UserMinus,
  Users,
} from 'lucide-react';
import { QUESTION_PACKS } from '../../shared/questions.ts';
import type {
  Language,
  RoomSettings,
  RoomStateSnapshot,
  ScoringPreset,
} from '../../shared/types.ts';
import {
  LANGUAGE_LABELS,
  SCORING_PRESET_LABELS,
  UI_TEXT,
} from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';
import { MochiMascot, type MochiCompanionProps } from './mochi/MochiMascot.tsx';

interface LobbyViewProps {
  room: RoomStateSnapshot;
  language: Language;
  mochi: MochiCompanionProps;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onKickPlayer: (playerId: string) => void;
  onStartGame: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  language,
  mochi,
  onUpdateSettings,
  onKickPlayer,
  onStartGame,
}) => {
  const t = UI_TEXT[language];
  const [copied, setCopied] = useState(false);

  const me = room.players.find((p) => p.id === room.myPlayerId);
  const isHost = Boolean(me?.isHost);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${room.code}`
      : `?room=${room.code}`;

  const handleCopyInvite = async () => {
    soundFX.playCopy();
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement('textarea');
      el.value = inviteUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const applySetting = (partial: Partial<RoomSettings>, positive = true) => {
    soundFX.playReadyChange(positive);
    onUpdateSettings(partial);
  };

  const togglePack = (packId: string) => {
    if (!isHost) return;
    const current = room.settings.packIds;
    if (current.includes(packId)) {
      if (current.length <= 1) return;
      soundFX.playReadyChange(false);
      onUpdateSettings({ packIds: current.filter((id) => id !== packId) });
    } else {
      soundFX.playReadyChange(true);
      onUpdateSettings({ packIds: [...current, packId] });
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-6 animate-card-enter">
      {/* Top Room Banner */}
      <section className="bg-gradient-to-r from-[#F2EAFF] via-white to-[#FFEAF2] border-2 border-[#E2D4FF] rounded-[28px] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_14px_36px_-18px_rgba(109,40,217,0.2)]">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[#7C3AED]">
            {t.lobbyTitle} · {room.settings.privacy === 'public' ? t.publicLabel : t.privateLabel}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-4xl sm:text-5xl font-extrabold font-mono tracking-widest text-[#24114A]">
              {room.code}
            </h1>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="mochi-btn-soft px-4 py-2.5 text-xs font-bold rounded-2xl flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">{t.copiedInvite}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-violet-600" />
                  <span>{t.copyInvite}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isHost ? (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onStartGame();
              }}
              onMouseEnter={() => soundFX.playHover()}
              className="mochi-btn-primary px-7 py-4 text-base font-bold rounded-2xl flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.startGame}</span>
            </button>
          ) : (
            <div className="text-sm font-bold text-[#4C2A85] bg-white/95 border-2 border-[#E2D4FF] px-5 py-3.5 rounded-2xl">
              {t.waitingHost}
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Players Area with Mochi perched naturally beside/above the player roster */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex justify-center">
            <MochiMascot placement="lobby" {...mochi} />
          </div>

          <section className="mochi-card rounded-[28px] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold font-display text-[#24114A] flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-600" />
                <span>{t.playersLabel}</span>
              </h2>
              <span className="text-xs font-mono font-bold text-[#7C3AED] tabular-nums">
                {room.players.length} / 20
              </span>
            </div>

            <div className="divide-y divide-[#EFE7FF]">
              {room.players.map((p) => (
                <div
                  key={p.id}
                  className="animate-pop-in py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-2xl text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs"
                      style={{ backgroundColor: p.color }}
                    >
                      {p.nickname.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#24114A] truncate flex items-center gap-1.5">
                        <span className="truncate">{p.nickname}</span>
                        {p.isHost && (
                          <Crown
                            className="w-3.5 h-3.5 text-amber-500 shrink-0"
                            aria-label={t.hostTag}
                          />
                        )}
                      </div>
                      <div className="text-xs text-[#5B388B]/75 flex items-center gap-1.5">
                        <span>{p.isHost ? t.hostTag : 'Ready'}</span>
                        {p.id === room.myPlayerId && (
                          <>
                            <span>·</span>
                            <span className="text-[#7C3AED] font-bold">{t.youTag}</span>
                          </>
                        )}
                        {!p.connected && (
                          <>
                            <span>·</span>
                            <span className="text-amber-600 font-semibold">{t.offlineTag}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {isHost && p.id !== room.myPlayerId && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onKickPlayer(p.id);
                      }}
                      title={t.kickBtn}
                      className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-[#FFF1F5] rounded-xl flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>{t.kickBtn}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Room Settings Panel */}
        <section className="mochi-card lg:col-span-7 rounded-[28px] p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-extrabold font-display text-[#24114A]">
              {t.settingsTitle}
            </h2>
            {!isHost && (
              <span className="text-xs font-semibold text-[#7C3AED]">
                Host controls match rules
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Rounds */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C2A85]">{t.roundsLabel}</div>
              <div className="flex items-center gap-1.5 bg-[#F6F1FF] p-1.5 rounded-2xl border border-[#E6DBFF]">
                {[3, 5, 7, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={!isHost}
                    onClick={() => applySetting({ rounds: num })}
                    className={`flex-1 py-2 text-xs font-mono font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                      room.settings.rounds === num
                        ? 'bg-[#7C3AED] text-white shadow-xs'
                        : 'text-[#4C2A85] hover:text-[#24114A]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Timer */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C2A85]">{t.timerLabel}</div>
              <div className="flex items-center gap-1.5 bg-[#F6F1FF] p-1.5 rounded-2xl border border-[#E6DBFF]">
                {[20, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => applySetting({ roundDurationSec: sec })}
                    className={`flex-1 py-2 text-xs font-mono font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                      room.settings.roundDurationSec === sec
                        ? 'bg-[#7C3AED] text-white shadow-xs'
                        : 'text-[#4C2A85] hover:text-[#24114A]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C2A85]">{t.privacyLabel}</div>
              <div className="flex items-center gap-1.5 bg-[#F6F1FF] p-1.5 rounded-2xl border border-[#E6DBFF]">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => applySetting({ privacy: 'public' }, true)}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.privacy === 'public'
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#4C2A85] hover:text-[#24114A]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t.publicLabel}</span>
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => applySetting({ privacy: 'private' }, false)}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.privacy === 'private'
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#4C2A85] hover:text-[#24114A]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.privateLabel}</span>
                </button>
              </div>
            </div>

            {/* Late Join */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C2A85]">{t.lateJoinLabel}</div>
              <div className="flex items-center gap-1.5 bg-[#F6F1FF] p-1.5 rounded-2xl border border-[#E6DBFF]">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => applySetting({ allowLateJoin: true }, true)}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.allowLateJoin
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-[#4C2A85] hover:text-[#24114A]'
                  }`}
                >
                  {t.enabledLabel}
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => applySetting({ allowLateJoin: false }, false)}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-default ${
                    !room.settings.allowLateJoin
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-[#4C2A85] hover:text-[#24114A]'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{t.disabledLabel}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Rarity Scoring Preset */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4C2A85]">{t.scoringLabel}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['classic', 'high_stakes', 'balanced'] as ScoringPreset[]).map((preset) => {
                const info = SCORING_PRESET_LABELS[language][preset];
                const active = room.settings.scoringPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={!isHost}
                    onClick={() => applySetting({ scoringPreset: preset })}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer disabled:cursor-default ${
                      active
                        ? 'border-[#7C3AED] bg-[#F5F0FF] shadow-xs'
                        : 'border-[#EAE0FF] bg-white hover:bg-[#FAF7FF]'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#24114A]">{info.name}</div>
                    <div className="text-xs font-mono text-[#7C3AED] mt-0.5 tabular-nums">
                      {info.range}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question Packs */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4C2A85]">{t.packsSelectLabel}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUESTION_PACKS.map((pack) => {
                const selected = room.settings.packIds.includes(pack.id);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => togglePack(pack.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'border-[#7C3AED] bg-[#F5F0FF] shadow-xs'
                        : 'border-[#EAE0FF] bg-white hover:bg-[#FAF7FF] opacity-65'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#24114A] truncate">
                        {pack.name[language]}
                      </div>
                      <div className="text-xs text-[#5B388B]/75 truncate">
                        {pack.description[language]}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 ${
                        selected ? 'bg-[#7C3AED] text-white' : 'border-2 border-[#D8C7FF] bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room Language */}
          {isHost && (
            <div className="pt-3 border-t border-[#EFE7FF] flex items-center justify-between gap-4">
              <span className="text-xs font-bold text-[#4C2A85]">Room Prompt Language</span>
              <div className="flex items-center gap-1.5 bg-[#F6F1FF] p-1 rounded-xl border border-[#E6DBFF]">
                {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => applySetting({ language: code })}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      room.settings.language === code
                        ? 'bg-[#7C3AED] text-white shadow-xs'
                        : 'text-[#4C2A85] hover:text-[#24114A]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
