"use client";

export type SoundPackId = "sfx-thock" | "sfx-blue" | "sfx-arcade" | "sfx-cyber";

class AvhAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private pack: SoundPackId = "sfx-thock";

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = window.localStorage.getItem("avh_muted") === "1";
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("avh_muted", muted ? "1" : "0");
    }
  }

  isMuted() {
    return this.muted;
  }

  setPack(pack: string) {
    if (
      pack === "sfx-thock" ||
      pack === "sfx-blue" ||
      pack === "sfx-arcade" ||
      pack === "sfx-cyber"
    ) {
      this.pack = pack;
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playKey(overridePack?: string) {
    const p = (overridePack as SoundPackId) || this.pack;
    const jitter = 0.94 + Math.random() * 0.12;
    if (p === "sfx-blue") {
      this.tone(1650 * jitter, 520, 0.032, "triangle", 0.06);
      this.tone(900 * jitter, 320, 0.025, "square", 0.025, 0.012);
    } else if (p === "sfx-arcade") {
      this.tone(480 * jitter, 760 * jitter, 0.045, "square", 0.03);
    } else if (p === "sfx-cyber") {
      this.tone(980 * jitter, 1480 * jitter, 0.048, "sine", 0.045);
    } else {
      // Creamy thock
      this.tone(240 * jitter, 85, 0.055, "triangle", 0.09);
      this.tone(520 * jitter, 160, 0.028, "sine", 0.035);
    }
  }

  playError() {
    this.tone(175, 110, 0.12, "sawtooth", 0.06);
  }

  playAccept() {
    this.tone(520, 780, 0.08, "triangle", 0.07);
    this.tone(780, 1040, 0.12, "sine", 0.06, 0.06);
  }

  playCombo(combo: number) {
    const base = Math.min(1100, 440 + combo * 16);
    this.tone(base, base * 1.25, 0.09, "sine", 0.055);
  }

  playBossHit(crit: boolean) {
    if (crit) {
      this.tone(360, 90, 0.14, "sawtooth", 0.08);
      this.tone(880, 1320, 0.12, "triangle", 0.06, 0.02);
    } else {
      this.tone(220, 75, 0.09, "triangle", 0.07);
    }
  }

  playBombTick(urgent: boolean) {
    this.tone(urgent ? 940 : 620, urgent ? 680 : 480, 0.045, "square", urgent ? 0.05 : 0.028);
  }

  playBombExplode() {
    this.tone(150, 36, 0.38, "sawtooth", 0.14);
    this.tone(95, 28, 0.45, "triangle", 0.12, 0.04);
  }

  playTileFlip() {
    this.tone(420, 620, 0.05, "sine", 0.035);
  }

  playCountdown(go: boolean) {
    if (go) {
      this.tone(660, 990, 0.22, "triangle", 0.09);
      this.tone(990, 1320, 0.24, "sine", 0.07, 0.04);
    } else {
      this.tone(440, 440, 0.11, "triangle", 0.07);
    }
  }

  playVictory() {
    this.tone(523.25, 523.25, 0.13, "triangle", 0.08, 0);
    this.tone(659.25, 659.25, 0.13, "triangle", 0.08, 0.1);
    this.tone(783.99, 783.99, 0.16, "triangle", 0.08, 0.2);
    this.tone(1046.5, 1046.5, 0.32, "sine", 0.09, 0.32);
  }

  playLevelUp() {
    this.tone(440, 554, 0.12, "triangle", 0.08, 0);
    this.tone(554, 659, 0.12, "triangle", 0.08, 0.09);
    this.tone(880, 1175, 0.28, "sine", 0.09, 0.19);
  }
}

export const soundEngine = new AvhAudioEngine();
