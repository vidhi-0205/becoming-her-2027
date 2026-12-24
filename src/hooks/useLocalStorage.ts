"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { writeStorage } from "@/lib/utils/storage";

const LOCAL_STORAGE_EVENT = "becoming-her-storage-change";
const STORAGE_PREFIX = "becoming-her-2027:";

function getScopedKey(key: string): string {
  return key.startsWith(STORAGE_PREFIX) ? key : `${STORAGE_PREFIX}${key}`;
}

function subscribeToHydration() {
  return () => {};
}

/**
 * SSR-safe localStorage hook powered by useSyncExternalStore.
 * Avoids hydration mismatches and stays in sync across components and tabs.
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const scopedKey = getScopedKey(key);

  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  );

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const handleStorage = (event: StorageEvent) => {
        if (event.key === scopedKey) {
          onStoreChange();
        }
      };

      const handleLocalChange = (event: Event) => {
        const customEvent = event as CustomEvent<string>;
        if (customEvent.detail === scopedKey) {
          onStoreChange();
        }
      };

      window.addEventListener("storage", handleStorage);
      window.addEventListener(LOCAL_STORAGE_EVENT, handleLocalChange);
      return () => {
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener(LOCAL_STORAGE_EVENT, handleLocalChange);
      };
    },
    [scopedKey]
  );

  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(scopedKey);
    } catch {
      return null;
    }
  }, [scopedKey]);

  const rawValue = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => null
  );

  const value = useMemo<T>(() => {
    if (rawValue === null) {
      return initialValue;
    }
    try {
      return JSON.parse(rawValue) as T;
    } catch {
      return initialValue;
    }
  }, [rawValue, initialValue]);

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const currentRaw = getSnapshot();
      let currentVal = initialValue;
      if (currentRaw !== null) {
        try {
          currentVal = JSON.parse(currentRaw) as T;
        } catch {
          currentVal = initialValue;
        }
      }
      const nextValue =
        updater instanceof Function ? updater(currentVal) : updater;
      writeStorage(key, nextValue);
      window.dispatchEvent(
        new CustomEvent(LOCAL_STORAGE_EVENT, { detail: scopedKey })
      );
    },
    [getSnapshot, initialValue, key, scopedKey]
  );

  return { value, setValue, isHydrated };
}
