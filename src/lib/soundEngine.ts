import { TimelineSegment } from './bubbleSortTimeline';

class SoundEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private valueToFreq(value: number, maxValue: number): number {
    const ratio = Math.max(0, Math.min(1, value / Math.max(1, maxValue)));
    return 240 + ratio * 520;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0,
    extraDest?: AudioNode | null
  ) {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    if (extraDest) {
      gain.connect(extraDest);
    }

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public unlock() {
    this.ensureContext();
  }

  public createStreamDestination(): {
    ctx: AudioContext;
    dest: MediaStreamAudioDestinationNode;
  } | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const dest = ctx.createMediaStreamDestination();
    return { ctx, dest };
  }

  public playSegmentCue(
    segment: TimelineSegment,
    maxValue: number,
    extraDest?: AudioNode | null
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (segment.type === 'compare' && segment.comparingIndices) {
      const [a, b] = segment.comparingIndices;
      const valA = segment.itemsBefore[a]?.value ?? 10;
      const valB = segment.itemsBefore[b]?.value ?? 10;
      this.playTone(ctx, this.valueToFreq(valA, maxValue), 0.11, 'sine', 0.06, 0, extraDest);
      this.playTone(ctx, this.valueToFreq(valB, maxValue), 0.11, 'sine', 0.06, 0.07, extraDest);
    } else if (segment.type === 'swap' && segment.swappingIndices) {
      const [a, b] = segment.swappingIndices;
      const valA = segment.itemsBefore[a]?.value ?? 10;
      const valB = segment.itemsBefore[b]?.value ?? 10;
      this.playTone(ctx, this.valueToFreq(valB, maxValue), 0.14, 'triangle', 0.08, 0, extraDest);
      this.playTone(ctx, this.valueToFreq(valA, maxValue), 0.16, 'triangle', 0.09, 0.11, extraDest);
    } else if (segment.type === 'lock_sorted' && segment.justLockedIndex !== null) {
      const val = segment.itemsBefore[segment.justLockedIndex]?.value ?? maxValue;
      this.playTone(ctx, this.valueToFreq(val, maxValue) * 1.15, 0.18, 'sine', 0.055, 0, extraDest);
    } else if (segment.type === 'outro' || segment.type === 'early_exit') {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        this.playTone(ctx, freq, 0.32, 'sine', 0.055, i * 0.08, extraDest);
      });
    }
  }
}

export const soundEngine = new SoundEngine();
