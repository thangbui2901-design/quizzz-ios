import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOUND_ASSETS = {
  correct: require('../../assets/sounds/correct.wav'),
  wrong: require('../../assets/sounds/wrong.wav'),
  celebration: require('../../assets/sounds/celebration.wav'),
};

type SoundKey = keyof typeof SOUND_ASSETS;

/**
 * Cross-platform zero-latency sound effects engine:
 * - Web: Crisp musical chimes synthesized directly via Web Audio API
 * - iOS / Android (.ipa): Preloaded local WAV assets via `expo-audio` (mixes cleanly with music)
 */
class SoundEffectsManager {
  private enabled = true;
  private ctx: AudioContext | null = null;
  private nativeReady = false;
  private nativePlayers: Partial<Record<SoundKey, AudioPlayer>> = {};

  setEnabled(val: boolean) {
    this.enabled = val;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private ensureNativeAudioReady() {
    if (Platform.OS === 'web' || this.nativeReady) return;
    this.nativeReady = true;
    try {
      setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
      }).catch(() => {});
      this.nativePlayers.correct = createAudioPlayer(SOUND_ASSETS.correct);
      this.nativePlayers.wrong = createAudioPlayer(SOUND_ASSETS.wrong);
      this.nativePlayers.celebration = createAudioPlayer(SOUND_ASSETS.celebration);
    } catch {
      // ignore on unsupported environments
    }
  }

  private playNative(key: SoundKey) {
    if (!this.enabled || Platform.OS === 'web') return;
    try {
      this.ensureNativeAudioReady();
      const player = this.nativePlayers[key];
      if (!player) return;
      player
        .seekTo(0)
        .then(() => {
          player.play();
        })
        .catch(() => {
          try {
            player.play();
          } catch {
            // ignore
          }
        });
    } catch {
      // ignore audio errors
    }
  }

  private getAudioContext(): AudioContext | null {
    if (!this.enabled || Platform.OS !== 'web' || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
    endFreq?: number
  ) {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Crisp ascending pleasant Duolingo/Apple-like chime for correct answer */
  playCorrect() {
    if (!this.enabled) return;
    if (Platform.OS !== 'web') {
      this.playNative('correct');
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      this.scheduleTone(ctx, 659.25, 0, 0.13, 'triangle', 0.14);
      this.scheduleTone(ctx, 880.0, 0.065, 0.19, 'sine', 0.15);
      this.scheduleTone(ctx, 1318.5, 0.065, 0.17, 'sine', 0.05);
    } catch {
      // ignore audio errors
    }
  }

  /** Soft low muted double-thud for wrong answer (clear, never harsh) */
  playWrong() {
    if (!this.enabled) return;
    if (Platform.OS !== 'web') {
      this.playNative('wrong');
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      this.scheduleTone(ctx, 240, 0, 0.11, 'triangle', 0.13, 195);
      this.scheduleTone(ctx, 185, 0.085, 0.16, 'sine', 0.14, 145);
    } catch {
      // ignore audio errors
    }
  }

  /** Celebratory rising arpeggio when finishing with high score (>= 80%) */
  playCelebration() {
    if (!this.enabled) return;
    if (Platform.OS !== 'web') {
      this.playNative('celebration');
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, freq, idx * 0.075, 0.24, 'triangle', 0.12);
      });
    } catch {
      // ignore audio errors
    }
  }
}

export const soundEffects = new SoundEffectsManager();
