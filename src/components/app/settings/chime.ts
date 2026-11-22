"use client";

// زنگ هشدار صوتی اختصاصی — از SettingsScreen جدا شده (تقسیم مکانیکی)
// از SettingsScreen دوباره صادر می‌شود تا مسیر ورود قبلی (MainApp) بدون تغییر بماند.

import {
  NOTE_A5,
  NOTE_D6,
  NOTE_G6,
  AUDIO_NOTE_INTERVAL,
  AUDIO_NOTE_DURATION,
  AUDIO_NOTE_ATTACK,
  AUDIO_NOTE_TOTAL,
  AUDIO_CLOSE_TIMEOUT,
} from "@/lib/constants";

export function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const notes = [NOTE_A5, NOTE_D6, NOTE_G6];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * AUDIO_NOTE_INTERVAL);
      g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_ATTACK);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_DURATION);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * AUDIO_NOTE_INTERVAL);
      o.stop(ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_TOTAL);
    });
    setTimeout(() => ctx.close(), AUDIO_CLOSE_TIMEOUT);
  } catch {
    // بی‌صدا در محیط‌های بدون صدا
  }
}
