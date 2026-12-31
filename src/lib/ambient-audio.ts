export type AmbientSoundMode = "silence" | "brown" | "rain";

export const AMBIENT_SOUND_LABELS: Record<AmbientSoundMode, string> = {
  silence: "Silêncio",
  brown: "Ruído Marrom",
  rain: "Chuva leve",
};

/**
 * Lightweight zero-asset ambient noise generator using Web Audio API.
 * Produces smooth brown noise or soft rain texture for focus sessions.
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private currentMode: AmbientSoundMode = "silence";
  private volume = 0.28;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext, mode: "brown" | "rain"): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4; // 4-second seamless buffer
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
      let lastOut = 0;

      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (mode === "brown") {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          output[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
        } else {
          // Soft rain: pink-leaning filtered noise with gentle droplet modulation
          lastOut = lastOut * 0.72 + white * 0.28;
          const mod = 0.82 + 0.18 * Math.sin((i / sampleRate) * 0.9 + ch * 1.4);
          output[i] = Math.max(-1, Math.min(1, lastOut * mod * 0.85));
        }
      }
    }
    return buffer;
  }

  setMode(mode: AmbientSoundMode) {
    if (mode === this.currentMode && this.sourceNode) return;
    this.stopSource();
    this.currentMode = mode;

    if (mode === "silence") return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const buffer = this.buildNoiseBuffer(ctx, mode);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (mode === "brown") {
      filter.type = "lowpass";
      filter.frequency.value = 340;
    } else {
      filter.type = "bandpass";
      filter.frequency.value = 1250;
      filter.Q.value = 0.55;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.01, this.volume * (mode === "rain" ? 0.65 : 0.9)),
      ctx.currentTime + 0.35
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.sourceNode = source;
    this.gainNode = gain;
  }

  setVolume(nextVolume: number) {
    this.volume = Math.max(0.05, Math.min(1, nextVolume));
    if (this.gainNode && this.ctx && this.currentMode !== "silence") {
      const scaled = this.volume * (this.currentMode === "rain" ? 0.65 : 0.9);
      this.gainNode.gain.setTargetAtTime(scaled, this.ctx.currentTime, 0.08);
    }
  }

  private stopSource() {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.sourceNode = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.gainNode = null;
    }
  }

  dispose() {
    this.stopSource();
    this.currentMode = "silence";
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
