"use client";
import { useSyncExternalStore } from "react";
const query = "(prefers-reduced-motion: reduce)";
const subscribe = (callback: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const snapshot = () => window.matchMedia(query).matches;
const serverSnapshot = () => false;
// Server and first hydration render must agree; immediately respect user preference afterward.
export function useHealthReducedMotion() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
