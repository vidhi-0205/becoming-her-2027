"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const TIMER_STORAGE_KEY = "becoming-her-2027:focus-timer";
const DEFAULT_SECONDS = 25 * 60;

interface StoredTimerState {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  endTimeMs: number | null;
}

interface FocusTimerContextValue {
  totalSeconds: number;
  remaining: number;
  running: boolean;
  progress: number;
  toggleRunning: () => void;
  reset: () => void;
  selectPreset: (seconds: number) => void;
}

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);

function readStoredTimer(): StoredTimerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredTimerState;
  } catch {
    return null;
  }
}

function writeStoredTimer(state: StoredTimerState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [totalSeconds, setTotalSeconds] = useState(DEFAULT_SECONDS);
  const [remaining, setRemaining] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(false);
  const [endTimeMs, setEndTimeMs] = useState<number | null>(null);

  // Hydrate exact timer state (including live running endTimeMs) on mount
  useEffect(() => {
    const saved = readStoredTimer();
    if (!saved) return;
    Promise.resolve().then(() => {
      setTotalSeconds(saved.totalSeconds || DEFAULT_SECONDS);
      if (saved.running && saved.endTimeMs) {
        const left = Math.max(0, Math.round((saved.endTimeMs - Date.now()) / 1000));
        setRemaining(left);
        setRunning(left > 0);
        setEndTimeMs(left > 0 ? saved.endTimeMs : null);
      } else {
        setRemaining(saved.remainingSeconds ?? saved.totalSeconds ?? DEFAULT_SECONDS);
        setRunning(false);
        setEndTimeMs(null);
      }
    });
  }, []);

  // Tick every second while running using endTimeMs so drift never occurs
  useEffect(() => {
    if (!running || !endTimeMs) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round((endTimeMs - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        setRunning(false);
        setEndTimeMs(null);
        writeStoredTimer({
          totalSeconds,
          remainingSeconds: 0,
          running: false,
          endTimeMs: null,
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, endTimeMs, totalSeconds]);

  // Cross-tab sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== TIMER_STORAGE_KEY || !e.newValue) return;
      try {
        const next = JSON.parse(e.newValue) as StoredTimerState;
        setTotalSeconds(next.totalSeconds);
        if (next.running && next.endTimeMs) {
          const left = Math.max(0, Math.round((next.endTimeMs - Date.now()) / 1000));
          setRemaining(left);
          setRunning(left > 0);
          setEndTimeMs(left > 0 ? next.endTimeMs : null);
        } else {
          setRemaining(next.remainingSeconds);
          setRunning(false);
          setEndTimeMs(null);
        }
      } catch {
        // Ignore malformed
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const toggleRunning = useCallback(() => {
    if (running) {
      const left = endTimeMs
        ? Math.max(0, Math.round((endTimeMs - Date.now()) / 1000))
        : remaining;
      setRunning(false);
      setEndTimeMs(null);
      setRemaining(left);
      writeStoredTimer({
        totalSeconds,
        remainingSeconds: left,
        running: false,
        endTimeMs: null,
      });
    } else {
      const base = remaining <= 0 ? totalSeconds : remaining;
      const target = Date.now() + base * 1000;
      setRemaining(base);
      setEndTimeMs(target);
      setRunning(true);
      writeStoredTimer({
        totalSeconds,
        remainingSeconds: base,
        running: true,
        endTimeMs: target,
      });
    }
  }, [running, endTimeMs, remaining, totalSeconds]);

  const reset = useCallback(() => {
    setRunning(false);
    setEndTimeMs(null);
    setRemaining(totalSeconds);
    writeStoredTimer({
      totalSeconds,
      remainingSeconds: totalSeconds,
      running: false,
      endTimeMs: null,
    });
  }, [totalSeconds]);

  const selectPreset = useCallback((seconds: number) => {
    setRunning(false);
    setEndTimeMs(null);
    setTotalSeconds(seconds);
    setRemaining(seconds);
    writeStoredTimer({
      totalSeconds: seconds,
      remainingSeconds: seconds,
      running: false,
      endTimeMs: null,
    });
  }, []);

  const progress =
    totalSeconds > 0
      ? Math.round(((totalSeconds - remaining) / totalSeconds) * 100)
      : 0;

  const value = useMemo(
    () => ({
      totalSeconds,
      remaining,
      running,
      progress,
      toggleRunning,
      reset,
      selectPreset,
    }),
    [totalSeconds, remaining, running, progress, toggleRunning, reset, selectPreset]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      {children}
    </FocusTimerContext.Provider>
  );
}

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used inside FocusTimerProvider");
  }
  return ctx;
}
