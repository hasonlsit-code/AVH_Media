"use client";

import type { VideoStyleKey } from "./styles";

/**
 * Nhạc nền "Happy Birthday" tự tổng hợp bằng Web Audio API (không cần file nhạc, không lo bản quyền).
 * Mỗi phong cách video có cách phối riêng: tempo, nhạc cụ, hợp âm nền, tiếng vọng.
 */

// [tần số Hz, độ dài (giây ở tempo 1.0)] — giọng Fa trưởng
const MELODY: [number, number][] = [
  [261.63, 0.36], [261.63, 0.18], [293.66, 0.54], [261.63, 0.54], [349.23, 0.54], [329.63, 1.0],
  [261.63, 0.36], [261.63, 0.18], [293.66, 0.54], [261.63, 0.54], [392.0, 0.54], [349.23, 1.0],
  [261.63, 0.36], [261.63, 0.18], [523.25, 0.54], [440.0, 0.54], [349.23, 0.54], [329.63, 0.54], [293.66, 1.0],
  [466.16, 0.36], [466.16, 0.18], [440.0, 0.54], [349.23, 0.54], [392.0, 0.54], [349.23, 1.25],
];

type Chord = "F" | "C" | "Bb";
const CHORDS: Chord[] = [
  "F", "F", "F", "F", "F", "C",
  "C", "C", "C", "C", "C", "F",
  "F", "F", "F", "F", "Bb", "Bb", "Bb",
  "Bb", "Bb", "F", "C", "C", "F",
];

const CHORD_NOTES: Record<Chord, number[]> = {
  F: [174.61, 220.0, 261.63],
  C: [130.81, 164.81, 196.0],
  Bb: [116.54, 146.83, 174.61],
};

interface MusicProfile {
  tempo: number;
  lead: OscillatorType;
  leadOctave: number;
  bell: boolean;
  pad: OscillatorType | null;
  bass: boolean;
  kick: boolean;
  echo: boolean;
  volume: number;
}

const PROFILES: Record<VideoStyleKey, MusicProfile> = {
  luxury: { tempo: 1.3, lead: "sine", leadOctave: 1, bell: true, pad: "sine", bass: false, kick: false, echo: true, volume: 0.32 },
  party: { tempo: 0.82, lead: "square", leadOctave: 1, bell: false, pad: null, bass: true, kick: true, echo: false, volume: 0.2 },
  pastel: { tempo: 1.1, lead: "sine", leadOctave: 2, bell: true, pad: "sine", bass: false, kick: false, echo: true, volume: 0.3 },
  cinematic: { tempo: 1.45, lead: "triangle", leadOctave: 1, bell: false, pad: "sawtooth", bass: false, kick: false, echo: true, volume: 0.3 },
  brand: { tempo: 1.0, lead: "triangle", leadOctave: 1, bell: false, pad: "sine", bass: true, kick: false, echo: false, volume: 0.28 },
};

interface NoteEvent {
  t: number;
  freq: number;
  dur: number;
  chord: Chord;
}

function buildEvents(profile: MusicProfile, totalSec: number): NoteEvent[] {
  const events: NoteEvent[] = [];
  let t = 0.3;
  while (t < totalSec - 1.2) {
    for (let i = 0; i < MELODY.length; i++) {
      const [freq, len] = MELODY[i];
      const dur = len * profile.tempo;
      if (t + dur > totalSec - 0.4) return events;
      events.push({ t, freq, dur, chord: CHORDS[i] });
      t += dur * 0.97;
    }
    t += 0.7 * profile.tempo;
  }
  return events;
}

export interface MusicHandle {
  stop: () => void;
  /** Luồng âm thanh để ghép vào video khi xuất file */
  stream: MediaStream | null;
}

export function startBirthdayMusic(
  styleKey: VideoStyleKey,
  totalSec: number,
  {
    offsetSec = 0,
    toSpeakers = true,
    forRecording = false,
  }: { offsetSec?: number; toSpeakers?: boolean; forRecording?: boolean } = {}
): MusicHandle | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!toSpeakers && !forRecording) return null;

  const profile = PROFILES[styleKey];
  const ctx = new AudioCtx();
  const now = ctx.currentTime + 0.06;

  const master = ctx.createGain();
  master.gain.value = profile.volume;

  let dest: MediaStreamAudioDestinationNode | null = null;
  if (forRecording) {
    dest = ctx.createMediaStreamDestination();
    master.connect(dest);
  }
  if (toSpeakers) master.connect(ctx.destination);

  // Tiếng vọng nhẹ cho các phong cách sang trọng / điện ảnh / pastel
  let bus: AudioNode = master;
  if (profile.echo) {
    const dry = ctx.createGain();
    dry.gain.value = 1;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.32 * profile.tempo;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.26;
    dry.connect(master);
    dry.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);
    bus = dry;
  }

  // Fade out cuối video
  const endAt = now + Math.max(0.5, totalSec - offsetSec);
  master.gain.setValueAtTime(profile.volume, Math.max(now, endAt - 1.6));
  master.gain.linearRampToValueAtTime(0.0001, endAt);

  const events = buildEvents(profile, totalSec).filter(
    (e) => e.t + e.dur > offsetSec
  );

  const playTone = (
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    peak: number,
    {
      attack = 0.02,
      decay = "pluck" as "pluck" | "sustain",
      filter = 0,
    } = {}
  ) => {
    if (start + dur < ctx.currentTime) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    if (decay === "pluck") {
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    } else {
      g.gain.setValueAtTime(peak, Math.max(start + attack, start + dur - 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    }
    if (filter > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = filter;
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(bus);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  };

  let lastChord: Chord | null = null;
  let chordStart = 0;

  const flushPad = (chord: Chord, from: number, to: number) => {
    if (!profile.pad || to - from < 0.15) return;
    CHORD_NOTES[chord].forEach((f) =>
      playTone(f, from, to - from + 0.25, profile.pad!, profile.pad === "sawtooth" ? 0.05 : 0.07, {
        attack: 0.25,
        decay: "sustain",
        filter: profile.pad === "sawtooth" ? 900 : 0,
      })
    );
  };

  events.forEach((e) => {
    const start = now + (e.t - offsetSec);
    if (start < now - 0.01) {
      lastChord = e.chord;
      chordStart = now;
      return;
    }
    const lead = e.freq * profile.leadOctave;
    const len = profile.bell ? e.dur * 1.8 : e.dur * 0.95;

    playTone(lead, start, len, profile.lead, profile.lead === "square" ? 0.22 : 0.6, {
      filter: profile.lead === "square" ? 2400 : 0,
    });
    if (profile.bell) {
      // Bồi âm tạo tiếng chuông / hộp nhạc lấp lánh
      playTone(lead * 2.005, start, len * 0.7, "sine", 0.14);
      playTone(lead * 3.01, start, len * 0.4, "sine", 0.05);
    }
    if (profile.bass) {
      playTone(CHORD_NOTES[e.chord][0] / 2, start, e.dur * 0.85, profile.kick ? "square" : "triangle", profile.kick ? 0.16 : 0.3, {
        filter: 520,
      });
    }
    if (profile.kick) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(130, start);
      osc.frequency.exponentialRampToValueAtTime(42, start + 0.14);
      g.gain.setValueAtTime(0.9, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(g);
      g.connect(bus);
      osc.start(start);
      osc.stop(start + 0.2);
    }

    if (e.chord !== lastChord) {
      if (lastChord) flushPad(lastChord, chordStart, start);
      lastChord = e.chord;
      chordStart = start;
    }
  });
  if (lastChord) {
    const last = events[events.length - 1];
    flushPad(lastChord, chordStart, now + (last ? last.t + last.dur - offsetSec : 0) + 0.4);
  }

  return {
    stream: dest ? dest.stream : null,
    stop: () => {
      ctx.close().catch(() => {});
    },
  };
}
