"use client";

import { soundEngine } from "./audio";

export function speakEnglish(text: string, rate = 0.95) {
  if (typeof window === "undefined" || soundEngine.isMuted()) return;
  const synth = window.speechSynthesis;
  if (!synth) return;
  try {
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = rate;
    synth.speak(utter);
  } catch {
    // Browser blocked or unavailable speech synthesis — safe no-op
  }
}
