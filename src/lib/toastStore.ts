import { signal } from "@preact/signals";

export type ToastVariant = "success" | "loading" | "warning" | "error" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  createdAt: number;
  duration?: number;
}

export const toasts = signal<ToastItem[]>([]);

/**
 * Show a new toast notification.
 */
export function showToast(
  variant: ToastVariant,
  title: string,
  duration?: number,
): string {
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  // Default duration is 2500ms
  const resolvedDuration = duration !== undefined ? duration : 2500;

  const newToast: ToastItem = {
    id,
    variant,
    title,
    duration: resolvedDuration,
    createdAt: Date.now(),
  };

  toasts.value = [newToast, ...toasts.value];

  if (newToast.duration && newToast.duration > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, newToast.duration);
  }

  return id;
}

/**
 * Update an existing toast by ID.
 */
export function updateToast(
  id: string,
  updates: Partial<Omit<ToastItem, "id">>
): void {
  toasts.value = toasts.value.map((t) => (t.id === id ? { ...t, ...updates } : t));
}

/**
 * Manually dismiss a toast by ID.
 */
export function dismissToast(id: string): void {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

/**
 * Clear all active toasts.
 */
export function clearToasts(): void {
  toasts.value = [];
}

/**
 * Convenience helper methods for each variant.
 */
export const toast = {
  success: (title: string, duration?: number) =>
    showToast("success", title, duration),

  info: (title: string, duration?: number) =>
    showToast("info", title, duration),

  loading: (title: string, duration?: number) =>
    showToast("loading", title, duration),

  warning: (title: string, duration?: number) =>
    showToast("warning", title, duration),

  error: (title: string, duration?: number) =>
    showToast("error", title, duration),

  update: updateToast,
  dismiss: dismissToast,
  clear: clearToasts,
};

