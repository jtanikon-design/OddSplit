import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  Eye,
  EyeOff,
  Gauge,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import type { Language } from '../../../shared/types.ts';
import type { MochiMood } from '../../lib/mochiDialogue.ts';
import { mochiVoice } from '../../lib/mochiVoice.ts';
import { MochiModel, StudioEnvironment } from './MochiModel.tsx';

export interface MochiMascotProps {
  variant: 'hero' | 'corner';
  mood: MochiMood;
  line: string;
  lineKey: number;
  language: Language;
  hidden: boolean;
  ecoMode: boolean;
  compact?: boolean;
  onToggleHidden: () => void;
  onToggleEco: () => void;
  onClickMascot: () => void;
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

export const MochiMascot: React.FC<MochiMascotProps> = ({
  variant,
  mood,
  line,
  lineKey,
  language,
  hidden,
  ecoMode,
  compact = false,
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
  const [showControls, setShowControls] = useState(false);

  // Draggable corner offset (relative to bottom-right anchor)
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  useEffect(() => {
    return mochiVoice.onSpeakingChange(setSpeaking);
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

  // Clamp drag offset on viewport resize so Mochi stays reachable
  useEffect(() => {
    const onResize = () => {
      setDragOffset((prev) => ({
        x: Math.max(-(window.innerWidth - 150), Math.min(12, prev.x)),
        y: Math.max(-(window.innerHeight - 170), Math.min(12, prev.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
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

  const handlePointerDown = (e: React.PointerEvent) => {
    if (variant !== 'corner') return;
    if ((e.target as HTMLElement).closest('button, input')) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
      moved: false,
    };

    const onWinMove = (ev: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const dx = ev.clientX - ds.startX;
      const dy = ev.clientY - ds.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        ds.moved = true;
      }
      if (ds.moved) {
        const minX = -(window.innerWidth - 150);
        const minY = -(window.innerHeight - 170);
        setDragOffset({
          x: Math.max(minX, Math.min(12, ds.origX + dx)),
          y: Math.max(minY, Math.min(12, ds.origY + dy)),
        });
      }
    };

    const onWinUp = () => {
      dragStateRef.current.active = false;
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
    };

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
  };

  // Hidden state: show discreet restore chip
  if (hidden) {
    return (
      <div className="fixed bottom-4 right-4 z-40">
        <button
          type="button"
          onClick={onToggleHidden}
          className="px-3.5 py-2 text-xs font-bold text-[#3B0764] bg-white/95 border border-violet-200 rounded-full shadow-md hover:bg-violet-50 transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-violet-600" />
          <span>Show Mochi</span>
        </button>
      </div>
    );
  }

  const effectiveDpr: [number, number] =
    isSoftwareGl || ecoMode ? [1, 1] : [1, 1.75];

  const renderCanvas = (heightClass: string) => (
    <div className={`relative ${heightClass} w-full select-none`}>
      {!webglFailed ? (
        <Canvas
          dpr={effectiveDpr}
          camera={{ position: [0, 0.12, 3.65], fov: 37 }}
          gl={{
            alpha: true,
            antialias: !isSoftwareGl && !ecoMode,
            powerPreference: ecoMode ? 'low-power' : 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (ev) => {
              ev.preventDefault();
              setWebglFailed(true);
            });
            gl.domElement.addEventListener('webglcontextrestored', () => {
              setWebglFailed(false);
            });
          }}
        >
          <StudioEnvironment ecoMode={ecoMode || isSoftwareGl} />
          <MochiModel
            mood={mood}
            speaking={speaking}
            clickBurst={clickBurst}
            ecoMode={ecoMode || isSoftwareGl}
            pointerRef={pointerRef}
            onMascotClick={triggerClickReaction}
          />
        </Canvas>
      ) : (
        <button
          type="button"
          onClick={triggerClickReaction}
          className="w-full h-full flex items-center justify-center cursor-pointer"
          aria-label="Mochi mascot"
        >
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-300 via-purple-400 to-violet-600 shadow-lg flex flex-col items-center justify-center border-2 border-white">
            <div className="flex gap-3">
              <span className="w-3.5 h-3.5 rounded-full bg-[#3B0764] border-2 border-white" />
              <span className="w-3.5 h-3.5 rounded-full bg-[#3B0764] border-2 border-white" />
            </div>
            <div className="w-5 h-2.5 rounded-b-full bg-[#3B0764] mt-1.5" />
          </div>
        </button>
      )}
    </div>
  );

  // HERO VARIANT (Homepage Hero Stage)
  if (variant === 'hero') {
    return (
      <div className="relative flex flex-col items-center justify-between w-full h-full min-h-[340px] sm:min-h-[390px] bg-gradient-to-b from-[#EDE9FE] via-[#F5F3FF] to-[#FCE7F3]/70 border border-violet-200/80 rounded-3xl p-5 sm:p-6 shadow-sm overflow-hidden">
        {/* Top Utility Strip */}
        <div className="w-full flex items-center justify-between gap-2 z-10">
          <span className="text-xs font-bold text-violet-800 tracking-wide">
            Mochi · Mischief Host
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReplay}
              title="Replay Mochi voice"
              className="p-1.5 rounded-lg bg-white/85 hover:bg-white text-violet-700 border border-violet-200/80 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleVoiceMute}
              title={voiceMuted ? 'Unmute Mochi voice' : 'Mute Mochi voice'}
              className="p-1.5 rounded-lg bg-white/85 hover:bg-white text-violet-700 border border-violet-200/80 transition-colors cursor-pointer"
            >
              {voiceMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-600" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            {!voiceMuted && (
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(voiceVolume * 100)}
                onChange={(e) => handleVoiceVolumeChange(Number(e.target.value) / 100)}
                aria-label="Mochi voice volume"
                className="w-14 accent-violet-600 cursor-pointer"
              />
            )}
            <button
              type="button"
              onClick={onToggleEco}
              title={ecoMode ? 'Eco 3D Mode: On' : 'Eco 3D Mode: Off'}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                ecoMode
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-white/85 text-violet-700 border-violet-200/80 hover:bg-white'
              }`}
            >
              <Gauge className="w-3 h-3" />
              <span>{ecoMode ? 'Eco' : '3D'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleHidden}
              title="Hide Mochi"
              className="p-1.5 rounded-lg bg-white/85 hover:bg-white text-slate-600 border border-violet-200/80 transition-colors cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Speech Bubble */}
        {bubbleOpen && line && (
          <div
            key={lineKey}
            className="animate-pop-in relative z-10 mt-2 max-w-sm bg-white border border-violet-200 text-[#1E103C] px-4 py-2.5 rounded-2xl shadow-sm text-xs sm:text-sm font-semibold text-center leading-snug"
          >
            {line}
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-r border-b border-violet-200 rotate-45" />
          </div>
        )}

        {/* 3D Canvas Stage */}
        <div className="w-full flex-1 flex items-center justify-center">
          {renderCanvas('h-56 sm:h-64')}
        </div>

        <div className="text-[11px] font-semibold text-violet-700/80 z-10">
          Tap Mochi for a pep talk
        </div>
      </div>
    );
  }

  // CORNER VARIANT (Lobby, Gameplay, Reveal, Leaderboard, Daily)
  // On mobile during active gameplay, keep Mochi compact & tucked away at bottom-right/top-right without ever covering the input!
  return (
    <div
      onPointerDown={handlePointerDown}
      style={{
        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
      }}
      className={`fixed z-40 touch-none select-none flex flex-col items-end gap-2 ${
        compact
          ? 'bottom-3 right-3 sm:bottom-5 sm:right-5'
          : 'bottom-4 right-4 sm:bottom-6 sm:right-6'
      }`}
    >
      {/* Speech Bubble (never blocks centered inputs; clickable to dismiss) */}
      {bubbleOpen && line && (
        <div
          key={lineKey}
          className="animate-pop-in relative max-w-[230px] sm:max-w-[270px] bg-white border border-violet-200 text-[#1E103C] px-3.5 py-2.5 rounded-2xl shadow-lg text-xs font-semibold leading-snug pointer-events-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <span>{line}</span>
            <button
              type="button"
              onClick={() => setBubbleOpen(false)}
              aria-label="Close speech bubble"
              className="text-violet-400 hover:text-violet-700 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 pt-1.5 border-t border-violet-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleReplay}
                title="Replay voice"
                className="p-1 rounded-md text-violet-600 hover:bg-violet-50 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleToggleVoiceMute}
                title={voiceMuted ? 'Unmute voice' : 'Mute voice'}
                className="p-1 rounded-md text-violet-600 hover:bg-violet-50 cursor-pointer"
              >
                {voiceMuted ? (
                  <VolumeX className="w-3 h-3 text-rose-500" />
                ) : (
                  <Volume2 className="w-3 h-3" />
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowControls((s) => !s)}
              className="text-[10px] font-bold text-violet-600 hover:text-violet-900 cursor-pointer"
            >
              {showControls ? 'Less' : 'Controls'}
            </button>
          </div>

          {showControls && (
            <div className="mt-2 pt-2 border-t border-violet-100 flex items-center justify-between gap-2">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(voiceVolume * 100)}
                onChange={(e) => handleVoiceVolumeChange(Number(e.target.value) / 100)}
                aria-label="Mochi voice volume"
                className="w-20 accent-violet-600 cursor-pointer"
              />
              <button
                type="button"
                onClick={onToggleEco}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                  ecoMode
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-violet-50 text-violet-700 border-violet-200'
                }`}
              >
                {ecoMode ? 'Eco On' : 'Eco Off'}
              </button>
              <button
                type="button"
                onClick={onToggleHidden}
                className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Hide
              </button>
            </div>
          )}
        </div>
      )}

      {/* Draggable / Clickable 3D Mochi Bubble */}
      <div
        className={`relative rounded-3xl bg-gradient-to-b from-[#EDE9FE]/90 to-[#DDD6FE]/90 border border-violet-300/80 shadow-lg cursor-grab active:cursor-grabbing overflow-hidden ${
          compact
            ? 'w-24 h-24 sm:w-32 sm:h-32'
            : 'w-28 h-28 sm:w-36 sm:h-36'
        }`}
        title="Click Mochi or drag to move"
      >
        {renderCanvas('h-full')}
        {!bubbleOpen && (
          <button
            type="button"
            onClick={onToggleHidden}
            title="Hide Mochi"
            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/80 text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <EyeOff className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
