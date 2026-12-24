const STORAGE_PREFIX = "becoming-her-2027:";

function getScopedKey(key: string): string {
  return key.startsWith(STORAGE_PREFIX) ? key : `${STORAGE_PREFIX}${key}`;
}

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(getScopedKey(key));
    if (raw === null) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(getScopedKey(key), JSON.stringify(value));
  } catch {
    // Ignore quota or private-browsing storage errors silently in shell
  }
}

export function removeStorage(key: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(getScopedKey(key));
  } catch {
    // Ignore storage removal errors
  }
}
