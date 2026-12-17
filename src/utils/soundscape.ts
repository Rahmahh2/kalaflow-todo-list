import type { FocusSoundscapeId } from '../types/productivity';

export const SOUNDSCAPE_OPTIONS: {
  id: FocusSoundscapeId;
  label: string;
  hint: string;
}[] = [
  { id: 'none', label: 'Hening', hint: 'Tanpa audio latar' },
  { id: 'rain', label: 'Hujan Lembut', hint: 'Derai halus menenangkan' },
  { id: 'brown', label: 'Deep Ambient', hint: 'Frekuensi rendah fokus penuh' },
  { id: 'tick', label: 'Detak Halus', hint: 'Ritme metronom 60 BPM' },
];

export class FocusSoundscapeEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private tickIntervalId: number | null = null;

  public start(mode: FocusSoundscapeId): void {
    this.stop();
    if (mode === 'none' || typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      if (mode === 'tick') {
        const triggerTick = () => {
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(840, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
          gain.gain.setValueAtTime(0.035, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.045);
        };
        triggerTick();
        this.tickIntervalId = window.setInterval(triggerTick, 1000);
        return;
      }

      const sampleRate = ctx.sampleRate;
      const bufferSize = sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);

      if (mode === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.8;
        }
      } else {
        // Gentle filtered rain noise
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * 0.45;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = mode === 'rain' ? 1100 : 380;
      filter.Q.value = mode === 'rain' ? 0.65 : 0.9;

      const gain = ctx.createGain();
      gain.gain.value = mode === 'rain' ? 0.08 : 0.14;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.sourceNode = source;
      this.gainNode = gain;
    } catch {
      this.stop();
    }
  }

  public stop(): void {
    if (this.tickIntervalId !== null) {
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // Ignore stop errors
      }
      this.sourceNode = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.gainNode = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
