import { create } from "zustand";

export type ToastType = "success" | "error" | "info" | "warning";

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState {
  toasts: Toast[];
  addToast: (
    message: string,
    type?: ToastType,
    duration?: number,
    options?: ToastOptions,
  ) => void;
  removeToast: (id: string) => void;
  runToastAction: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (message, type = "info", duration = 4000, options = {}) => {
    const id = crypto.randomUUID();
    set((state) => ({
      toasts: [
        ...state.toasts,
        {
          id,
          type,
          message,
          duration,
          actionLabel: options.actionLabel,
          onAction: options.onAction,
        },
      ],
    }));

    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, duration);
    }
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  runToastAction: (id) =>
    set((state) => {
      const toast = state.toasts.find((t) => t.id === id);
      toast?.onAction?.();
      return {
        toasts: state.toasts.filter((t) => t.id !== id),
      };
    }),
}));
