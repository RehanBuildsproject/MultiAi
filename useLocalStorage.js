import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * useLocalStorage with:
 * - functional updates based on latest value (no stale closure)
 * - quota-exceeded handling (surfaces via `error` state + console, keeps UI state)
 * - cross-tab sync via `storage` event
 * - debounced writes option
 */
export function useLocalStorage(key, initialValue, { debounceMs = 0 } = {}) {
  const [error, setError] = useState(null);
  const timerRef = useRef(null);

  const [stored, setStored] = useState(() => {
    try {
      const item = localStorage.getItem(key);
      return item !== null ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const storedRef = useRef(stored);
  storedRef.current = stored;

  const write = useCallback((valueToStore) => {
    try {
      localStorage.setItem(key, JSON.stringify(valueToStore));
      setError(null);
    } catch (e) {
      const isQuota = e?.name === 'QuotaExceededError' || e?.code === 22 || e?.code === 1014;
      const msg = isQuota
        ? 'Browser storage is full. Your latest change could not be saved — free up space or export/delete old chats.'
        : 'Could not save to browser storage: ' + (e?.message || String(e));
      console.error('localStorage set failed', e);
      setError(msg);
    }
  }, [key]);

  const setValue = useCallback((value) => {
    const valueToStore = value instanceof Function ? value(storedRef.current) : value;
    setStored(valueToStore);
    if (debounceMs > 0) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => write(valueToStore), debounceMs);
    } else {
      write(valueToStore);
    }
  }, [write, debounceMs]);

  // Cross-tab sync
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== key) return;
      try {
        setStored(e.newValue !== null ? JSON.parse(e.newValue) : initialValue);
      } catch { /* ignore malformed cross-tab values */ }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [stored, setValue, error];
}
