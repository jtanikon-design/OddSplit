class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.45;

  constructor() {
    try {
      const savedMute = localStorage.getItem('oddsplit_muted');
      const savedVol = localStorage.getItem('oddsplit_volume');
      if (savedMute === 'true') this.muted = true;
      if (savedVol !== null) {
        const v = Number(savedVol);
        if (!Number.isNaN(v) && v >= 0 && v <= 1) this.volume = v;
      }
    } catch {
      // Ignore storage access issues
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem('oddsplit_muted', String(m));
    } catch {
      // ignore
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem('oddsplit_volume', String(this.volume));
    } catch {
      // ignore
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainScale = 0.25,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    const peak = Math.max(0.001, this.volume * gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playAccepted(): void {
    this.tone(587.33, 0.09, 'triangle', 0.25, 0);
    this.tone(880, 0.14, 'triangle', 0.22, 0.055);
  }

  public playRejected(): void {
    this.tone(220, 0.12, 'sawtooth', 0.14, 0);
    this.tone(175, 0.15, 'sawtooth', 0.14, 0.08);
  }

  public playTick(urgent = false): void {
    this.tone(urgent ? 960 : 660, 0.045, 'sine', urgent ? 0.22 : 0.1, 0);
  }

  public playRoundStart(): void {
    this.tone(440, 0.12, 'triangle', 0.22, 0);
    this.tone(554.37, 0.12, 'triangle', 0.22, 0.08);
    this.tone(659.25, 0.22, 'triangle', 0.25, 0.16);
  }

  public playReveal(): void {
    this.tone(392, 0.14, 'triangle', 0.2, 0);
    this.tone(493.88, 0.14, 'triangle', 0.2, 0.09);
    this.tone(587.33, 0.16, 'triangle', 0.22, 0.18);
    this.tone(783.99, 0.32, 'triangle', 0.25, 0.27);
  }

  public playCrown(): void {
    this.tone(523.25, 0.12, 'triangle', 0.24, 0);
    this.tone(659.25, 0.12, 'triangle', 0.24, 0.08);
    this.tone(783.99, 0.14, 'triangle', 0.24, 0.16);
    this.tone(1046.5, 0.35, 'triangle', 0.28, 0.24);
  }
}

export const soundFX = new SoundEngine();
