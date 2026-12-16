import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Gauge,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language } from '../../../shared/types.ts';
import type { MochiMood } from '../../lib/mochiDialogue.ts';
import { mochiVoice } from '../../lib/mochiVoice.ts';

const MochiStage = lazy(() => import('./MochiStage.tsx'));

export type MochiPlacement = 'hero' | 'lobby' | 'gameplay' | 'reveal' | 'podium';

export interface MochiCompanionProps {
  mood: MochiMood;
  line: string;
  lineKey: number;
  language: Language;
  hidden: boolean;
  ecoMode: boolean;
  onToggleHidden: () => void;
  onToggleEco: () => void;
  onClickMascot: () => void;
}

export interface MochiMascotProps extends MochiCompanionProps {
  placement: MochiPlacement;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const SIZE_CLASSES: Record<MochiPlacement, string> = {
  hero: 'w-44 h-44 sm:w-56 sm:h-56 lg:w-64 lg:h-64',
  lobby: 'w-28 h-28 sm:w-32 sm:h-32',
  gameplay: 'w-20 h-20 sm:w-24 sm:h-24 lg:w-44 lg:h-44',
  reveal: 'w-28 h-28 sm:w-36 sm:h-36 lg:w-44 lg:h-44',
  podium: 'w-32 h-32 sm:w-40 sm:h-40 lg:w-48 lg:h-48',
};

export const MochiMascot: React.FC<MochiMascotProps> = ({
  placement,
  mood,
  line,
  lineKey,
  language,
  hidden,
  ecoMode,
  className = '',
  onToggleHidden,
  onToggleEco,
  onClickMascot,
}) => {
  const [voiceMuted, setVoiceMuted] = useState(() => mochiVoice.isMuted());
  const [voiceVolume, setVoiceVolume] = useState(() => mochiVoice.getVolume());
  const [speaking, setSpeaking] = useState(false);
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [clickBurst, setClickBurst] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);

  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  useEffect(() => {
    const unsubSpeak = mochiVoice.onSpeakingChange(setSpeaking);
    const unsubSettings = mochiVoice.onSettingsChange(() => {
      setVoiceMuted(mochiVoice.isMuted());
      setVoiceVolume(mochiVoice.getVolume());
    });
    return () => {
      unsubSpeak();
      unsubSettings();
    };
  }, []);

  // Re-open bubble whenever a fresh dialogue event arrives
  useEffect(() => {
    if (line) {
      setBubbleOpen(true);
    }
  }, [line, lineKey]);

  // Subtle global cursor tracking for Mochi's gaze
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const handleToggleVoiceMute = () => {
    const next = !voiceMuted;
    mochiVoice.setMuted(next);
    setVoiceMuted(next);
  };

  const handleVoiceVolumeChange = (val: number) => {
    mochiVoice.setVolume(val);
    setVoiceVolume(val);
    if (voiceMuted && val > 0) {
      mochiVoice.setMuted(false);
      setVoiceMuted(false);
    }
  };

  const handleReplay = () => {
    if (voiceMuted) {
      mochiVoice.setMuted(false);
      setVoiceMuted(false);
    }
    mochiVoice.speak(line, language, true);
    setClickBurst((b) => b + 1);
  };

  const triggerClickReaction = useCallback(() => {
    setClickBurst((b) => b + 1);
    setBubbleOpen(true);
    onClickMascot();
  }, [onClickMascot]);

  // Inline discreet restore button when Mochi is hidden (never a fixed corner widget)
  if (hidden) {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <button
          type="button"
          onClick={onToggleHidden}
          className="px-3 py-1.5 text-xs font-bold text-[#3B0764] bg-white/80 hover:bg-white border border-violet-200/80 rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-violet-600" />
          <span>Show Mochi</span>
        </button>
      </div>
    );
  }

  const effectiveDpr: [number, number] =
    isSoftwareGl || ecoMode ? [1, 1] : [1, 1.75];

  const isHorizontalMobile = placement === 'gameplay' || placement === 'lobby';

  return (
    <div
      className={`relative bg-transparent border-0 shadow-none flex ${
        isHorizontalMobile
          ? 'flex-row lg:flex-col items-center gap-3 lg:gap-1'
          : 'flex-col items-center gap-1'
      } ${className}`}
    >
      {/* Speech Bubble — Crisp marshmallow cloud, directly attached to Mochi */}
      {bubbleOpen && line && (
        <div
          key={lineKey}
          className={`animate-pop-in relative z-10 bg-white/95 backdrop-blur-xs border-2 border-[#E2D4FF] text-[#24114A] px-4 py-2.5 rounded-3xl shadow-[0_10px_24px_-12px_rgba(109,40,217,0.28)] text-xs sm:text-[13px] font-semibold leading-snug ${
            isHorizontalMobile
              ? 'order-2 lg:order-1 max-w-[235px] sm:max-w-[265px] text-left lg:text-center'
              : 'max-w-[265px] sm:max-w-[305px] text-center'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex-1">{line}</span>
            {placement !== 'hero' && (
              <button
                type="button"
                onClick={() => setBubbleOpen(false)}
                aria-label="Dismiss Mochi message"
                className="text-violet-400 hover:text-violet-700 shrink-0 mt-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {/* Tail pointing toward Mochi */}
          <div
            aria-hidden="true"
            className={`w-3 h-3 bg-white/95 border-[#E2D4FF] rotate-45 ${
              isHorizontalMobile
                ? 'hidden lg:block absolute -bottom-[7px] left-1/2 -translate-x-1/2 border-r-2 border-b-2'
                : 'absolute -bottom-[7px] left-1/2 -translate-x-1/2 border-r-2 border-b-2'
            }`}
          />
        </div>
      )}

      {/* 100% Transparent WebGL 3D Character Stage (Zero rectangular card or border) */}
      <div
        className={`relative shrink-0 select-none bg-transparent ${
          isHorizontalMobile ? 'order-1 lg:order-2' : ''
        } ${SIZE_CLASSES[placement]}`}
        title="Click Mochi!"
      >
        {!webglFailed ? (
          <Suspense
            fallback={
              <button
                type="button"
                onClick={triggerClickReaction}
                className="w-full h-full flex items-center justify-center cursor-pointer"
                aria-label="Mochi mascot"
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-300 via-purple-400 to-violet-600 shadow-md flex flex-col items-center justify-center border-2 border-white">
                  <div className="flex gap-3">
                    <span className="w-3 h-3 rounded-full bg-[#3B0764] border-2 border-white" />
                    <span className="w-3 h-3 rounded-full bg-[#3B0764] border-2 border-white" />
                  </div>
                  <div className="w-4 h-2 rounded-b-full bg-[#3B0764] mt-1.5" />
                </div>
              </button>
            }
          >
            <MochiStage
              mood={mood}
              speaking={speaking}
              clickBurst={clickBurst}
              ecoMode={ecoMode}
              isSoftwareGl={isSoftwareGl}
              effectiveDpr={effectiveDpr}
              pointerRef={pointerRef}
              onMascotClick={triggerClickReaction}
              onWebglFailed={setWebglFailed}
            />
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={triggerClickReaction}
            className="w-full h-full flex items-center justify-center cursor-pointer"
            aria-label="Mochi mascot"
          >
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-300 via-purple-400 to-violet-600 shadow-md flex flex-col items-center justify-center border-2 border-white">
              <div className="flex gap-3">
                <span className="w-3 h-3 rounded-full bg-[#3B0764] border-2 border-white" />
                <span className="w-3 h-3 rounded-full bg-[#3B0764] border-2 border-white" />
              </div>
              <div className="w-4 h-2 rounded-b-full bg-[#3B0764] mt-1.5" />
            </div>
          </button>
        )}
      </div>

      {/* Subtle Unobtrusive Voice & Visibility Controls tucked cleanly below Mochi */}
      <div
        className={`relative flex flex-col items-center gap-1.5 ${
          isHorizontalMobile ? 'order-3 hidden lg:flex' : ''
        }`}
      >
        <div className="flex items-center gap-1 opacity-70 hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={handleReplay}
            title="Replay Mochi voice"
            aria-label="Replay Mochi voice"
            className="p-1.5 rounded-lg text-violet-700 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleToggleVoiceMute}
            title={voiceMuted ? 'Unmute Mochi voice' : 'Mute Mochi voice'}
            aria-label={voiceMuted ? 'Unmute Mochi voice' : 'Mute Mochi voice'}
            className="p-1.5 rounded-lg text-violet-700 hover:bg-white/80 transition-colors cursor-pointer"
          >
            {voiceMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowAudioMenu((s) => !s)}
            title="Mochi voice & 3D settings"
            aria-label="Mochi voice & 3D settings"
            className="p-1.5 rounded-lg text-violet-700 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleHidden}
            title="Hide Mochi"
            aria-label="Hide Mochi"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>

        {showAudioMenu && (
          <div className="animate-pop-in flex items-center gap-2.5 bg-white/95 backdrop-blur-xs border border-violet-200 rounded-xl px-3 py-1.5 shadow-sm text-[11px] font-bold text-[#2E1065]">
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(voiceVolume * 100)}
              onChange={(e) => handleVoiceVolumeChange(Number(e.target.value) / 100)}
              aria-label="Mochi voice volume"
              className="w-16 accent-violet-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={onToggleEco}
              className={`px-2 py-0.5 rounded-lg border flex items-center gap-1 cursor-pointer ${
                ecoMode
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-violet-50 text-violet-700 border-violet-200'
              }`}
            >
              <Gauge className="w-3 h-3" />
              <span>{ecoMode ? 'Eco' : '3D'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
