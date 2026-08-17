import { useState, useEffect } from "preact/hooks";

/**
 * Custom hook to debounce any fast-changing value (e.g. text or numeric inputs)
 * @param value The value to debounce
 * @param delayMs Delay in milliseconds before updating debouncedValue (default 400ms)
 */
export function useDebounce<T>(value: T, delayMs: number = 400): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
