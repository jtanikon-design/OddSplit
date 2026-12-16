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

  const togglePack = (packId: string) => {
    if (!isHost) return;
    const current = room.settings.packIds;
    if (current.includes(packId)) {
      if (current.length <= 1) return;
      onUpdateSettings({ packIds: current.filter((id) => id !== packId) });
    } else {
      onUpdateSettings({ packIds: [...current, packId] });
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-12 space-y-6 animate-card-enter">
      {/* Top Room Banner */}
      <section className="bg-gradient-to-r from-[#EDE9FE] via-white to-[#FCE7F3]/70 border border-violet-200 rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-violet-700">
            {t.lobbyTitle} · {room.settings.privacy === 'public' ? t.publicLabel : t.privateLabel}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-4xl sm:text-5xl font-extrabold font-mono tracking-widest text-[#2E1065]">
              {room.code}
            </h1>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-4 py-2.5 text-xs font-bold text-[#2E1065] bg-white hover:bg-violet-50 border border-violet-200 rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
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
              onClick={onStartGame}
              className="px-7 py-4 text-base font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 active:scale-[0.99] rounded-2xl flex items-center gap-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-violet-600/20"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.startGame}</span>
            </button>
          ) : (
            <div className="text-sm font-bold text-violet-900 bg-white/90 border border-violet-200 px-5 py-3.5 rounded-2xl">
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

          <section className="bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold font-display text-[#1E103C] flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-600" />
                <span>{t.playersLabel}</span>
              </h2>
              <span className="text-xs font-mono font-bold text-violet-700 tabular-nums">
                {room.players.length} / 20
              </span>
            </div>

            <div className="divide-y divide-violet-100">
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
                    <div className="font-bold text-sm text-[#1E103C] truncate flex items-center gap-1.5">
                      <span className="truncate">{p.nickname}</span>
                      {p.isHost && (
                        <Crown
                          className="w-3.5 h-3.5 text-amber-500 shrink-0"
                          aria-label={t.hostTag}
                        />
                      )}
                    </div>
                    <div className="text-xs text-[#4C1D95]/70 flex items-center gap-1.5">
                      <span>{p.isHost ? t.hostTag : 'Ready'}</span>
                      {p.id === room.myPlayerId && (
                        <>
                          <span>·</span>
                          <span className="text-violet-700 font-bold">{t.youTag}</span>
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
                    onClick={() => onKickPlayer(p.id)}
                    title={t.kickBtn}
                    className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
        <section className="lg:col-span-7 bg-white/95 border border-violet-200/80 rounded-3xl p-6 space-y-6 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-extrabold font-display text-[#1E103C]">
              {t.settingsTitle}
            </h2>
            {!isHost && (
              <span className="text-xs font-semibold text-violet-600">
                Host controls match rules
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Rounds */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C1D95]">{t.roundsLabel}</div>
              <div className="flex items-center gap-1.5 bg-violet-50 p-1 rounded-2xl border border-violet-100">
                {[3, 5, 7, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ rounds: num })}
                    className={`flex-1 py-2 text-xs font-mono font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                      room.settings.rounds === num
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'text-[#4C1D95] hover:text-[#2E1065]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Timer */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C1D95]">{t.timerLabel}</div>
              <div className="flex items-center gap-1.5 bg-violet-50 p-1 rounded-2xl border border-violet-100">
                {[20, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ roundDurationSec: sec })}
                    className={`flex-1 py-2 text-xs font-mono font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                      room.settings.roundDurationSec === sec
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'text-[#4C1D95] hover:text-[#2E1065]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C1D95]">{t.privacyLabel}</div>
              <div className="flex items-center gap-1.5 bg-violet-50 p-1 rounded-2xl border border-violet-100">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ privacy: 'public' })}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.privacy === 'public'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-[#4C1D95] hover:text-[#2E1065]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{t.publicLabel}</span>
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ privacy: 'private' })}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.privacy === 'private'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-[#4C1D95] hover:text-[#2E1065]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t.privateLabel}</span>
                </button>
              </div>
            </div>

            {/* Late Join */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4C1D95]">{t.lateJoinLabel}</div>
              <div className="flex items-center gap-1.5 bg-violet-50 p-1 rounded-2xl border border-violet-100">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ allowLateJoin: true })}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-default ${
                    room.settings.allowLateJoin
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-[#4C1D95] hover:text-[#2E1065]'
                  }`}
                >
                  {t.enabledLabel}
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ allowLateJoin: false })}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-default ${
                    !room.settings.allowLateJoin
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-[#4C1D95] hover:text-[#2E1065]'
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
            <div className="text-xs font-bold text-[#4C1D95]">{t.scoringLabel}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['classic', 'high_stakes', 'balanced'] as ScoringPreset[]).map((preset) => {
                const info = SCORING_PRESET_LABELS[language][preset];
                const active = room.settings.scoringPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ scoringPreset: preset })}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:cursor-default ${
                      active
                        ? 'border-violet-600 bg-violet-50 shadow-xs'
                        : 'border-violet-200/80 bg-white hover:bg-violet-50/40'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#1E103C]">{info.name}</div>
                    <div className="text-xs font-mono text-violet-700 mt-0.5 tabular-nums">
                      {info.range}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Question Packs */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4C1D95]">{t.packsSelectLabel}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUESTION_PACKS.map((pack) => {
                const selected = room.settings.packIds.includes(pack.id);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => togglePack(pack.id)}
                    className={`p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'border-violet-600 bg-violet-50/80 shadow-xs'
                        : 'border-violet-200/70 bg-white hover:bg-violet-50/30 opacity-65'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#1E103C] truncate">
                        {pack.name[language]}
                      </div>
                      <div className="text-xs text-[#4C1D95]/70 truncate">
                        {pack.description[language]}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 ${
                        selected ? 'bg-violet-600 text-white' : 'border border-violet-300 bg-white'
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
            <div className="pt-3 border-t border-violet-100 flex items-center justify-between gap-4">
              <span className="text-xs font-bold text-[#4C1D95]">Room Prompt Language</span>
              <div className="flex items-center gap-1.5 bg-violet-50 p-1 rounded-xl border border-violet-100">
                {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onUpdateSettings({ language: code })}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      room.settings.language === code
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'text-[#4C1D95] hover:text-[#2E1065]'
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
