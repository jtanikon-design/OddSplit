import React, { useEffect, useState } from 'react';
import {
  Music,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language } from '../../shared/types.ts';
import { mochiVoice } from '../lib/mochiVoice.ts';
import { soundFX, type AudioSettingsState } from '../lib/sound.ts';

interface AudioSettingsModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
}

const LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    muteAll: string;
    unmuteAll: string;
    master: string;
    music: string;
    sfx: string;
    mochiVoice: string;
    testSfx: string;
    on: string;
    off: string;
  }
> = {
  en: {
    title: 'Audio Settings',
    subtitle: 'Saved automatically across sessions',
    muteAll: 'Mute All Audio',
    unmuteAll: 'All Audio Muted',
    master: 'Master Volume',
    music: 'Background Music',
    sfx: 'Sound Effects',
    mochiVoice: 'Mochi Voice',
    testSfx: 'Preview Sound',
    on: 'On',
    off: 'Off',
  },
  es: {
    title: 'Ajustes de Audio',
    subtitle: 'Se guarda automáticamente',
    muteAll: 'Silenciar Todo',
    unmuteAll: 'Todo Silenciado',
    master: 'Volumen Maestro',
    music: 'Música de Fondo',
    sfx: 'Efectos de Sonido',
    mochiVoice: 'Voz de Mochi',
    testSfx: 'Probar Sonido',
    on: 'Activo',
    off: 'No',
  },
  fr: {
    title: 'Réglages Audio',
    subtitle: 'Sauvegardé automatiquement',
    muteAll: 'Tout Couper',
    unmuteAll: 'Audio Coupé',
    master: 'Volume Principal',
    music: 'Musique de Fond',
    sfx: 'Effets Sonores',
    mochiVoice: 'Voix de Mochi',
    testSfx: 'Tester le Son',
    on: 'Activé',
    off: 'Coupé',
  },
  de: {
    title: 'Audio-Einstellungen',
    subtitle: 'Wird automatisch gespeichert',
    muteAll: 'Alles Stumm',
    unmuteAll: 'Alles Stummgeschaltet',
    master: 'Gesamtlautstärke',
    music: 'Hintergrundmusik',
    sfx: 'Soundeffekte',
    mochiVoice: 'Mochi-Stimme',
    testSfx: 'Ton testen',
    on: 'An',
    off: 'Aus',
  },
};

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  open,
  language,
  onClose,
}) => {
  const l = LABELS[language];
  const [audio, setAudio] = useState<AudioSettingsState>(() => soundFX.getState());
  const [voiceVolume, setVoiceVolume] = useState(() => mochiVoice.getVolume());
  const [voiceMuted, setVoiceMuted] = useState(() => mochiVoice.isMuted());

  useEffect(() => {
    const unsubAudio = soundFX.subscribe(setAudio);
    const unsubVoice = mochiVoice.onSettingsChange(() => {
      setVoiceVolume(mochiVoice.getVolume());
      setVoiceMuted(mochiVoice.isMuted());
    });
    return () => {
      unsubAudio();
      unsubVoice();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#24114A]/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-settings-title"
      onClick={onClose}
    >
      <div
        className="animate-pop-in mochi-card w-full max-w-md rounded-[28px] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="audio-settings-title"
              className="text-xl font-extrabold font-display text-[#24114A] flex items-center gap-2"
            >
              <Sliders className="w-5 h-5 text-violet-600" />
              <span>{l.title}</span>
            </h2>
            <p className="text-xs font-medium text-[#5B388B]/80 mt-0.5">{l.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close audio settings"
            className="p-2 rounded-xl text-[#4C2A85] hover:bg-[#F3E8FF] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mute All Switch */}
        <button
          type="button"
          onClick={() => {
            const next = !audio.muted;
            soundFX.setMuted(next);
            if (!next) {
              soundFX.unlockFromGesture();
              soundFX.playReadyChange(true);
            }
          }}
          className={`w-full px-4 py-3 rounded-2xl border-2 font-bold text-sm flex items-center justify-between transition-colors cursor-pointer ${
            audio.muted
              ? 'bg-[#FFF1F5] border-rose-300 text-rose-700'
              : 'bg-[#F7F3FF] border-[#E2D4FF] text-[#24114A] hover:bg-[#EFE7FF]'
          }`}
        >
          <span className="flex items-center gap-2">
            {audio.muted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-violet-600" />
            )}
            <span>{audio.muted ? l.unmuteAll : l.muteAll}</span>
          </span>
          <span className="text-xs font-mono font-extrabold">
            {audio.muted ? l.off : l.on}
          </span>
        </button>

        <div className="space-y-4">
          {/* Master Volume */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C2A85]">
              <span>{l.master}</span>
              <span className="font-mono tabular-nums text-[#24114A]">
                {Math.round(audio.masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(audio.masterVolume * 100)}
              onChange={(e) => soundFX.setMasterVolume(Number(e.target.value) / 100)}
              aria-label={l.master}
              className="w-full accent-violet-600 cursor-pointer"
            />
          </div>

          {/* Background Music */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C2A85]">
              <span className="flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-violet-600" />
                <span>{l.music}</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !audio.musicEnabled;
                    soundFX.setMusicEnabled(next);
                    soundFX.playReadyChange(next);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    audio.musicEnabled
                      ? 'bg-[#ECFDF5] text-emerald-700 border-emerald-200'
                      : 'bg-white text-[#5B388B] border-[#E2D4FF]'
                  }`}
                >
                  {audio.musicEnabled ? l.on : l.off}
                </button>
                <span className="font-mono tabular-nums text-[#24114A] w-9 text-right">
                  {Math.round(audio.musicVolume * 100)}%
                </span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(audio.musicVolume * 100)}
              onChange={(e) => soundFX.setMusicVolume(Number(e.target.value) / 100)}
              aria-label={l.music}
              className="w-full accent-violet-600 cursor-pointer"
            />
          </div>

          {/* Sound Effects */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C2A85]">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>{l.sfx}</span>
              </span>
              <span className="font-mono tabular-nums text-[#24114A]">
                {Math.round(audio.sfxVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(audio.sfxVolume * 100)}
              onChange={(e) => soundFX.setSfxVolume(Number(e.target.value) / 100)}
              aria-label={l.sfx}
              className="w-full accent-violet-600 cursor-pointer"
            />
          </div>

          {/* Mochi Voice */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#4C2A85]">
              <span>{l.mochiVoice}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceMuted;
                    mochiVoice.setMuted(next);
                    soundFX.playReadyChange(!next);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    !voiceMuted
                      ? 'bg-[#F5F0FF] text-violet-700 border-[#DFCFFF]'
                      : 'bg-[#FFF1F5] text-rose-600 border-rose-200'
                  }`}
                >
                  {!voiceMuted ? l.on : l.off}
                </button>
                <span className="font-mono tabular-nums text-[#24114A] w-9 text-right">
                  {Math.round(voiceVolume * 100)}%
                </span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(voiceVolume * 100)}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                mochiVoice.setVolume(v);
                if (voiceMuted && v > 0) mochiVoice.setMuted(false);
              }}
              aria-label={l.mochiVoice}
              className="w-full accent-violet-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[#EFE7FF] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              soundFX.unlockFromGesture();
              soundFX.playRareAnswer();
            }}
            className="mochi-btn-soft px-4 py-2 text-xs font-bold rounded-2xl cursor-pointer"
          >
            {l.testSfx}
          </button>
        </div>
      </div>
    </div>
  );
};
