import type { Language } from '../../shared/types.ts';
import { soundFX } from './sound.ts';

class MochiVoiceEngine {
  private muted = false;
  private volume = 0.8;
  private lastSpokenText = '';
  private lastLanguage: Language = 'en';
  private speaking = false;
  private listeners = new Set<(speaking: boolean) => void>();
  private stateListeners = new Set<() => void>();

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

    // Stop active speech immediately if global Mute All is activated
    soundFX.subscribe((audio) => {
      if (audio.muted || audio.masterVolume <= 0.005) {
        this.stop();
      }
    });
  }

  public onSpeakingChange(cb: (speaking: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public onSettingsChange(cb: () => void): () => void {
    this.stateListeners.add(cb);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  private emitSettings(): void {
    for (const cb of this.stateListeners) {
      cb();
    }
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

  public getEffectiveVolume(): number {
    if (this.muted || soundFX.isMuted()) return 0;
    return Math.max(0, Math.min(1, this.volume * soundFX.getMasterVolume()));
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
    this.emitSettings();
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem('mochi_voice_volume', String(this.volume));
    } catch {
      // ignore
    }
    this.emitSettings();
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
    const effective = this.getEffectiveVolume();
    if (effective <= 0.005 || typeof window === 'undefined') return;
    const out = soundFX.getSfxOutput();
    if (!out) return;
    try {
      const { ctx, destination } = out;
      const now = ctx.currentTime;
      const notes = [520, 680, 610, 790];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + idx * 0.06 + 0.05);
        gain.gain.setValueAtTime(0.001, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(
          Math.max(0.001, effective * 0.14),
          now + idx * 0.06 + 0.015
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.055);
        osc.connect(gain);
        gain.connect(destination);
        osc.onended = () => {
          osc.disconnect();
          gain.disconnect();
        };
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

    const effective = this.getEffectiveVolume();
    if (effective <= 0.005 || !text.trim()) return;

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
        utter.volume = effective;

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
