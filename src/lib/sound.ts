export type MusicMode = 'off' | 'idle' | 'lobby' | 'gameplay' | 'reveal' | 'podium';

export interface AudioSettingsState {
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicEnabled: boolean;
}

const STORAGE_KEYS = {
  muted: 'oddsplit_muted',
  masterVolume: 'oddsplit_audio_master',
  musicVolume: 'oddsplit_audio_music',
  sfxVolume: 'oddsplit_audio_sfx',
  legacyVolume: 'oddsplit_volume',
  musicEnabled: 'oddsplit_music_enabled',
} as const;

function readBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function readNum(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return !Number.isNaN(n) && n >= 0 && n <= 1 ? n : fallback;
  } catch {
    return fallback;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private muted = false;
  private masterVolume = 0.85;
  private musicVolume = 0.36;
  private sfxVolume = 0.72;
  private musicEnabled = true;

  private unlocked = false;
  private musicMode: MusicMode = 'idle';
  private musicSchedulerId: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;

  private cooldowns = new Map<string, number>();
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 16;
  private listeners = new Set<(state: AudioSettingsState) => void>();

  constructor() {
    this.muted = readBool(STORAGE_KEYS.muted, false);
    this.masterVolume = readNum(STORAGE_KEYS.masterVolume, 0.85);
    this.musicVolume = readNum(STORAGE_KEYS.musicVolume, 0.36);
    const legacySfx = readNum(STORAGE_KEYS.legacyVolume, 0.72);
    this.sfxVolume = readNum(STORAGE_KEYS.sfxVolume, legacySfx);
    this.musicEnabled = readBool(STORAGE_KEYS.musicEnabled, true);

    if (typeof window !== 'undefined') {
      const unlockHandler = () => this.unlockFromGesture();
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseMusicSmoothly();
        } else if (this.unlocked) {
          this.syncMusicPlayback();
        }
      });
    }
  }

  public subscribe(cb: (state: AudioSettingsState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public getState(): AudioSettingsState {
    return {
      muted: this.muted,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      musicEnabled: this.musicEnabled,
    };
  }

  private emit(): void {
    const snap = this.getState();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  private save(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage restrictions
    }
  }

  public unlockFromGesture(): void {
    this.unlocked = true;
    const ctx = this.getContext(false);
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.syncMusicPlayback();
  }

  public getContext(requireUnmuted = true): AudioContext | null {
    if (requireUnmuted && this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.applyGains(true);
    }

    if (this.ctx.state === 'suspended' && this.unlocked) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getSfxOutput(): { ctx: AudioContext; destination: AudioNode } | null {
    const ctx = this.getContext(true);
    if (!ctx || !this.sfxGain) return null;
    return { ctx, destination: this.sfxGain };
  }

  private applyGains(immediate = false): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.muted ? 0 : this.masterVolume;
    const targetSfx = this.sfxVolume;
    const shouldPlayMusic =
      !this.muted &&
      this.musicEnabled &&
      this.musicVolume > 0.005 &&
      this.musicMode !== 'off' &&
      !(typeof document !== 'undefined' && document.hidden);
    const targetMusic = shouldPlayMusic ? this.musicVolume * 0.28 : 0;

    if (immediate) {
      this.masterGain.gain.setValueAtTime(targetMaster, now);
      this.sfxGain.gain.setValueAtTime(targetSfx, now);
      this.musicGain.gain.setValueAtTime(targetMusic, now);
    } else {
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.03);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.25);
    }
  }

  // Backward-compatible getters/setters + full mixer controls
  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.sfxVolume;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.save(STORAGE_KEYS.muted, String(m));
    this.applyGains(false);
    this.syncMusicPlayback();
    this.emit();
  }

  public setMasterVolume(v: number): void {
    this.masterVolume = clamp01(v);
    this.save(STORAGE_KEYS.masterVolume, String(this.masterVolume));
    if (this.muted && this.masterVolume > 0) {
      this.muted = false;
      this.save(STORAGE_KEYS.muted, 'false');
    }
    this.applyGains(false);
    this.syncMusicPlayback();
    this.emit();
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = clamp01(v);
    this.save(STORAGE_KEYS.musicVolume, String(this.musicVolume));
    if (this.musicVolume > 0 && !this.musicEnabled) {
      this.musicEnabled = true;
      this.save(STORAGE_KEYS.musicEnabled, 'true');
    }
    this.applyGains(false);
    this.syncMusicPlayback();
    this.emit();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.save(STORAGE_KEYS.musicEnabled, String(enabled));
    this.applyGains(false);
    this.syncMusicPlayback();
    this.emit();
  }

  public setSfxVolume(v: number): void {
    this.sfxVolume = clamp01(v);
    this.save(STORAGE_KEYS.sfxVolume, String(this.sfxVolume));
    this.save(STORAGE_KEYS.legacyVolume, String(this.sfxVolume));
    this.applyGains(false);
    this.emit();
  }

  public setVolume(v: number): void {
    this.setSfxVolume(v);
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.stepIndex = 0;
    this.applyGains(false);
    this.syncMusicPlayback();
  }

  private canTrigger(key: string, cooldownMs: number): boolean {
    if (this.muted || this.masterVolume <= 0.005 || this.sfxVolume <= 0.005) return false;
    if (!this.unlocked) return false;
    const now = performance.now();
    const prev = this.cooldowns.get(key) ?? 0;
    if (now - prev < cooldownMs) return false;
    this.cooldowns.set(key, now);
    return true;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainScale = 0.22,
    delay = 0,
    endFreq?: number,
    cutoffHz = 4200
  ): void {
    const out = this.getSfxOutput();
    if (!out || this.activeSfxVoices >= this.maxSfxVoices) return;
    const { ctx, destination } = out;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);

    const peak = Math.max(0.0008, gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.014, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    this.activeSfxVoices += 1;
    osc.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  // ==================== 1. INTERACTIVE UI SOUNDS ====================

  public playClick(): void {
    if (!this.canTrigger('ui:click', 55)) return;
    this.tone(680, 0.048, 'sine', 0.14, 0, 480, 3200);
  }

  public playHover(): void {
    if (!this.canTrigger('ui:hover', 150)) return;
    this.tone(920, 0.028, 'sine', 0.045, 0, 1080, 3600);
  }

  public playCopy(): void {
    if (!this.canTrigger('ui:copy', 120)) return;
    this.tone(783.99, 0.065, 'triangle', 0.16, 0, undefined, 4600);
    this.tone(1174.66, 0.11, 'sine', 0.18, 0.055, undefined, 5200);
  }

  public playReadyChange(enabled = true): void {
    if (!this.canTrigger('ui:ready', 70)) return;
    if (enabled) {
      this.tone(523.25, 0.06, 'triangle', 0.14, 0);
      this.tone(783.99, 0.085, 'triangle', 0.15, 0.045);
    } else {
      this.tone(659.25, 0.06, 'triangle', 0.13, 0);
      this.tone(440, 0.085, 'triangle', 0.13, 0.045);
    }
  }

  public playRoomCreated(): void {
    if (!this.canTrigger('ui:room_create', 250)) return;
    this.tone(523.25, 0.1, 'triangle', 0.18, 0);
    this.tone(659.25, 0.1, 'triangle', 0.18, 0.07);
    this.tone(783.99, 0.18, 'triangle', 0.21, 0.14);
  }

  public playRoomJoined(): void {
    if (!this.canTrigger('ui:room_join', 220)) return;
    this.tone(587.33, 0.085, 'triangle', 0.17, 0);
    this.tone(880, 0.15, 'sine', 0.19, 0.065);
  }

  // ==================== 2. GAMEPLAY SOUNDS ====================

  public playRoundStart(): void {
    if (!this.canTrigger('game:round_start', 300)) return;
    this.tone(440, 0.11, 'triangle', 0.2, 0);
    this.tone(554.37, 0.11, 'triangle', 0.2, 0.075);
    this.tone(659.25, 0.13, 'triangle', 0.22, 0.15);
    this.tone(880, 0.24, 'sine', 0.24, 0.22);
  }

  public playCountdownBegin(): void {
    if (!this.canTrigger('game:countdown_start', 400)) return;
    this.tone(783.99, 0.14, 'sine', 0.14, 0, 784, 3800);
  }

  public playTick(urgent = false): void {
    if (!this.canTrigger('game:tick', 140)) return;
    if (urgent) {
      this.tone(987.77, 0.055, 'triangle', 0.2, 0, 880, 4200);
      this.tone(1318.51, 0.045, 'sine', 0.11, 0.025, undefined, 4800);
    } else {
      this.tone(660, 0.045, 'sine', 0.1, 0, undefined, 3200);
    }
  }

  public playAccepted(): void {
    if (!this.canTrigger('game:accepted', 75)) return;
    this.tone(587.33, 0.08, 'triangle', 0.22, 0);
    this.tone(880, 0.13, 'triangle', 0.22, 0.05);
    this.tone(1174.66, 0.12, 'sine', 0.14, 0.095);
  }

  public playRejected(): void {
    if (!this.canTrigger('game:rejected', 95)) return;
    this.tone(250, 0.11, 'triangle', 0.2, 0, 175, 1100);
    this.tone(185, 0.14, 'triangle', 0.18, 0.075, 130, 900);
  }

  public playTimerEnd(): void {
    if (!this.canTrigger('game:timer_end', 450)) return;
    this.tone(659.25, 0.16, 'triangle', 0.2, 0, 523.25, 2800);
    this.tone(392.0, 0.34, 'sine', 0.22, 0.12, undefined, 2400);
  }

  public playReveal(): void {
    if (!this.canTrigger('game:reveal', 280)) return;
    this.tone(392.0, 0.12, 'triangle', 0.18, 0);
    this.tone(493.88, 0.12, 'triangle', 0.18, 0.08);
    this.tone(587.33, 0.14, 'triangle', 0.2, 0.16);
    this.tone(783.99, 0.28, 'sine', 0.23, 0.24);
  }

  public playRareAnswer(): void {
    if (!this.canTrigger('game:rare', 350)) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1318.51];
    notes.forEach((f, idx) => {
      this.tone(f, idx === notes.length - 1 ? 0.34 : 0.12, 'sine', 0.21, idx * 0.06, undefined, 5800);
    });
  }

  public playMatchingAnswers(): void {
    if (!this.canTrigger('game:matching', 240)) return;
    this.tone(587.33, 0.08, 'triangle', 0.16, 0);
    this.tone(587.33, 0.08, 'triangle', 0.15, 0.09);
  }

  public playJinxDetected(): void {
    if (!this.canTrigger('game:jinx', 350)) return;
    this.tone(622.25, 0.12, 'triangle', 0.2, 0, 440, 2400);
    this.tone(466.16, 0.14, 'triangle', 0.2, 0.1, 311.13, 2000);
    this.tone(349.23, 0.22, 'sine', 0.21, 0.21, 261.63, 1600);
  }

  // ==================== 3. CELEBRATION SOUNDS ====================

  public playCrown(): void {
    if (!this.canTrigger('celeb:crown', 350)) return;
    this.tone(523.25, 0.12, 'triangle', 0.22, 0);
    this.tone(659.25, 0.12, 'triangle', 0.22, 0.075);
    this.tone(783.99, 0.14, 'triangle', 0.23, 0.15);
    this.tone(1046.5, 0.34, 'sine', 0.26, 0.225);
  }

  public playScoreUp(): void {
    if (!this.canTrigger('celeb:score', 180)) return;
    this.tone(659.25, 0.08, 'sine', 0.14, 0);
    this.tone(880, 0.1, 'sine', 0.15, 0.055);
    this.tone(1174.66, 0.14, 'sine', 0.14, 0.11);
  }

  public playRoundWin(): void {
    if (!this.canTrigger('celeb:round_win', 400)) return;
    this.tone(523.25, 0.1, 'triangle', 0.2, 0);
    this.tone(659.25, 0.1, 'triangle', 0.2, 0.08);
    this.tone(783.99, 0.12, 'triangle', 0.21, 0.16);
    this.tone(987.77, 0.12, 'sine', 0.2, 0.24);
    this.tone(1046.5, 0.3, 'sine', 0.24, 0.32);
  }

  public playFinalWinner(): void {
    if (!this.canTrigger('celeb:final_winner', 600)) return;
    const fanfare = [
      { f: 523.25, t: 0, d: 0.11 },
      { f: 659.25, t: 0.09, d: 0.11 },
      { f: 783.99, t: 0.18, d: 0.12 },
      { f: 1046.5, t: 0.28, d: 0.18 },
      { f: 783.99, t: 0.42, d: 0.1 },
      { f: 1046.5, t: 0.52, d: 0.42 },
    ];
    for (const n of fanfare) {
      this.tone(n.f, n.d, 'triangle', 0.23, n.t, undefined, 5000);
    }
    // Warm harmonic chord pad on resolve
    this.tone(261.63, 0.48, 'sine', 0.16, 0.52, undefined, 1600);
    this.tone(659.25, 0.44, 'sine', 0.15, 0.52, undefined, 3400);
  }

  public playMochiCelebrate(): void {
    if (!this.canTrigger('celeb:mochi', 350)) return;
    this.tone(783.99, 0.075, 'sine', 0.15, 0, 987.77, 5000);
    this.tone(1046.5, 0.09, 'sine', 0.16, 0.08, 1318.5, 5600);
    this.tone(1567.98, 0.16, 'sine', 0.14, 0.17, undefined, 6000);
  }

  public playDailyComplete(): void {
    if (!this.canTrigger('celeb:daily', 500)) return;
    this.tone(587.33, 0.11, 'triangle', 0.2, 0);
    this.tone(739.99, 0.11, 'triangle', 0.2, 0.09);
    this.tone(880, 0.13, 'triangle', 0.21, 0.18);
    this.tone(1174.66, 0.36, 'sine', 0.24, 0.27);
  }

  // ==================== 4. BACKGROUND MUSIC SEQUENCER ====================

  private syncMusicPlayback(): void {
    const active =
      this.unlocked &&
      !this.muted &&
      this.musicEnabled &&
      this.musicVolume > 0.005 &&
      this.musicMode !== 'off' &&
      !(typeof document !== 'undefined' && document.hidden);

    if (!active) {
      this.pauseMusicSmoothly();
      return;
    }

    const ctx = this.getContext(false);
    if (!ctx) return;
    this.applyGains(false);

    if (this.musicSchedulerId === null) {
      this.nextNoteTime = ctx.currentTime + 0.08;
      this.musicSchedulerId = setInterval(() => this.scheduleMusicLookahead(), 110);
    }
  }

  private pauseMusicSmoothly(): void {
    this.applyGains(false);
    if (this.musicSchedulerId !== null) {
      clearInterval(this.musicSchedulerId);
      this.musicSchedulerId = null;
    }
  }

  private scheduleMusicLookahead(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.muted || !this.musicEnabled || this.musicVolume <= 0.005) {
      return;
    }

    const bpm =
      this.musicMode === 'gameplay'
        ? 124
        : this.musicMode === 'lobby'
          ? 110
          : this.musicMode === 'reveal'
            ? 112
            : 102;
    const stepDur = 60 / bpm / 2; // eighth notes

    while (this.nextNoteTime < ctx.currentTime + 0.24) {
      this.scheduleMusicStep(this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  private scheduleMusicStep(step: number, time: number, stepDur: number): void {
    const ctx = this.ctx;
    const dest = this.musicGain;
    if (!ctx || !dest) return;

    // Playful C-major / F-major / G-major pastel chord cycle
    const chordBar = Math.floor(step / 8); // 4 bars of 8 eighth-notes
    const bassRoots = [130.81, 174.61, 196.0, 164.81]; // C3, F3, G3, E3
    const arps: number[][] = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [349.23, 440.0, 523.25, 659.25], // Fmaj7
      [392.0, 493.88, 587.33, 659.25], // G6
      [329.63, 392.0, 493.88, 587.33], // Em7
    ];

    const local = step % 8;
    const isGameplay = this.musicMode === 'gameplay';
    const isLobby = this.musicMode === 'lobby';

    // Warm soft bass pulse on beats
    if (local === 0 || local === 4 || (isGameplay && (local === 2 || local === 6))) {
      this.musicNote(
        bassRoots[chordBar],
        stepDur * 1.4,
        'sine',
        isGameplay ? 0.28 : 0.2,
        time,
        520
      );
    }

    // Light marimba-like arpeggio pluck
    const arpPattern = isGameplay ? [0, 1, 2, 3, 2, 1, 3, 2] : [0, -1, 1, 2, -1, 3, 2, 1];
    const noteIdx = arpPattern[local];
    if (noteIdx >= 0) {
      const freq = arps[chordBar][noteIdx];
      this.musicNote(
        freq,
        stepDur * (isGameplay ? 0.85 : 1.15),
        'triangle',
        isGameplay ? 0.17 : 0.13,
        time,
        isGameplay ? 2600 : 1900
      );
    }

    // Gentle sparkle high-bell on bar downbeat in lobby/podium/reveal
    if ((isLobby || this.musicMode === 'podium' || this.musicMode === 'reveal') && local === 0 && chordBar % 2 === 0) {
      this.musicNote(arps[chordBar][3] * 2, stepDur * 1.8, 'sine', 0.06, time, 3200);
    }

    // Soft rhythmic shaker pulse in gameplay & lobby
    if ((isGameplay && local % 2 === 1) || (isLobby && local === 4)) {
      this.musicNote(1480, 0.025, 'sine', isGameplay ? 0.035 : 0.02, time, 2200);
    }
  }

  private musicNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    level: number,
    when: number,
    cutoffHz: number
  ): void {
    const ctx = this.ctx;
    const dest = this.musicGain;
    if (!ctx || !dest) return;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, when);

    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(level, when + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(dest);

    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  public dispose(): void {
    this.pauseMusicSmoothly();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.compressor = null;
    }
  }
}

export const soundFX = new SoundEngine();
