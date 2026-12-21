"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Sound = "click" | "close" | "done" | "switch";
const soundNotes: Record<Sound, number[]> = { click: [510], close: [405, 295], done: [523, 659, 784], switch: [435, 540] };

export function useFinanceSound(example: boolean) {
  const [enabled, setEnabled] = useState(true);
  const context = useRef<AudioContext | null>(null);
  const lastSound = useRef(-1000);
  useEffect(() => {
    if (!example) {
      try { setEnabled(sessionStorage.getItem("sb-finance-sound") !== "mute"); } catch { /* no storage */ }
    }
    return () => {
      if (context.current && context.current.state !== "closed") void context.current.close().catch(() => {});
      context.current = null;
    };
  }, [example]);

  const play = useCallback(async (what: Sound, force = false) => {
    if ((!enabled && !force) || document.visibilityState === "hidden") return;
    if (!force && what === "click" && performance.now() - lastSound.current < 60) return;
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    lastSound.current = performance.now();
    try {
      const audio = context.current ??= new Audio();
      if (audio.state !== "running") await audio.resume();
      if (audio !== context.current || (audio.state as string) !== "running") return;
      soundNotes[what].forEach((frequency, i) => {
        const start = audio.currentTime + .01 + i * .052;
        const note = audio.createOscillator(), gain = audio.createGain();
        note.type = what === "done" ? "triangle" : "sine";
        note.frequency.value = frequency;
        gain.gain.setValueAtTime(.001, start);
        gain.gain.exponentialRampToValueAtTime(what === "done" ? .07 : .045, start + .013);
        gain.gain.exponentialRampToValueAtTime(.001, start + .112);
        note.connect(gain); gain.connect(audio.destination);
        note.onended = () => { note.disconnect(); gain.disconnect(); };
        note.start(start); note.stop(start + .12);
      });
    } catch { /* UI still works when sound is unavailable */ }
  }, [enabled]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    if (!example) {
      try { sessionStorage.setItem("sb-finance-sound", next ? "on" : "mute"); } catch { /* no storage */ }
    }
    if (next) void play("click", true);
  };
  return { enabled, toggle, play };
}
