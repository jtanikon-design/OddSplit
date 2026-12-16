import type { Language } from '../../shared/types.ts';

class MochiVoiceEngine {
  private muted = false;
  private volume = 0.8;
  private lastSpokenText = '';
  private lastLanguage: Language = 'en';
  private speaking = false;
  private listeners = new Set<(speaking: boolean) => void>();
  private audioCtx: AudioContext | null = null;

  constructor() {
    try {
      const m = localStorage.getItem('mochi_voice_muted');
      const v = localStorage.getItem('mochi_voice_volume');
      if (m === 'true') this.muted = true;
      if (v !== null) {
        const parsed = Number(v);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) {
          this.volume = parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  public onSpeakingChange(cb: (speaking: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emitSpeaking(val: boolean): void {
    this.speaking = val;
    for (const cb of this.listeners) {
      cb(val);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isSpeaking(): boolean {
    return this.speaking;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) this.stop();
    try {
      localStorage.setItem('mochi_voice_muted', String(m));
    } catch {
      // ignore
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem('mochi_voice_volume', String(this.volume));
    } catch {
      // ignore
    }
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.emitSpeaking(false);
  }

  private playCartoonChirp(): void {
    if (this.muted || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      const now = this.audioCtx.currentTime;
      const notes = [520, 680, 610, 790];
      notes.forEach((freq, idx) => {
        if (!this.audioCtx) return;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + idx * 0.06 + 0.05);
        gain.gain.setValueAtTime(0.001, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(
          Math.max(0.001, this.volume * 0.12),
          now + idx * 0.06 + 0.015
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.055);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.06);
      });
    } catch {
      // ignore audio errors
    }
  }

  private pickVoice(lang: Language): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const prefix = lang === 'en' ? 'en' : lang === 'es' ? 'es' : lang === 'fr' ? 'fr' : 'de';
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    if (!matching.length) return voices[0];

    const preferred = matching.find((v) =>
      /samantha|google|victoria|karen|amelie|paulina|monica|anna|natural/i.test(v.name)
    );
    return preferred ?? matching[0];
  }

  public speak(text: string, lang: Language = 'en', forceReplay = false): void {
    this.lastSpokenText = text;
    this.lastLanguage = lang;

    if (this.muted || !text.trim()) return;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voice = this.pickVoice(lang);
        if (voice) utter.voice = voice;
        utter.lang =
          lang === 'es' ? 'es-ES' : lang === 'fr' ? 'fr-FR' : lang === 'de' ? 'de-DE' : 'en-US';
        // Playful cartoon blob pitch & snappy tempo
        utter.pitch = 1.42;
        utter.rate = 1.12;
        utter.volume = this.volume;

        utter.onstart = () => this.emitSpeaking(true);
        utter.onend = () => this.emitSpeaking(false);
        utter.onerror = () => {
          this.emitSpeaking(false);
          if (!forceReplay) this.playCartoonChirp();
        };

        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fallback below
      }
    }

    this.playCartoonChirp();
    this.emitSpeaking(true);
    setTimeout(() => this.emitSpeaking(false), 600);
  }

  public replay(): void {
    if (this.lastSpokenText) {
      this.speak(this.lastSpokenText, this.lastLanguage, true);
    }
  }
}

export const mochiVoice = new MochiVoiceEngine();
