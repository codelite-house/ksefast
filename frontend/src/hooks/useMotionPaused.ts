import { useSyncExternalStore } from "react";

/**
 * Wstrzymanie animacji (WCAG 2.2.2). Stan trzymamy tylko w pamięci karty, a atrybut
 * `data-motion="paused"` na <html> zatrzymuje wszystkie animacje CSS (patrz theme.ts).
 */

let paused = false;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const setMotionPaused = (value: boolean) => {
  paused = value;
  if (value) document.documentElement.dataset.motion = "paused";
  else delete document.documentElement.dataset.motion;
  listeners.forEach((listener) => listener());
};

export const useMotionPaused = (): boolean => useSyncExternalStore(subscribe, () => paused, () => false);
