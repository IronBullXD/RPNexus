import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useToastStore, ToastType } from "../store/stores/toastStore";
import { Icon } from "./Icon";

const toastStyles: Record<ToastType, string> = {
  success: "bg-emerald-900/90 border-emerald-500 text-emerald-100",
  error: "bg-red-900/90 border-red-500 text-red-100",
  info: "bg-slate-800/90 border-slate-500 text-slate-100",
  warning: "bg-amber-900/90 border-amber-500 text-amber-100",
};

const toastIcons: Record<ToastType, string> = {
  success: "checkmark",
  error: "alert-triangle",
  info: "lightbulb",
  warning: "alert-triangle",
};

const ToastContainer: React.FC = () => {
  const { toasts, removeToast, runToastAction } = useToastStore();

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-lg border shadow-lg backdrop-blur-md max-w-sm w-full ${toastStyles[toast.type]}`}
          >
            <Icon
              name={toastIcons[toast.type]}
              className="w-5 h-5 shrink-0 mt-0.5"
            />
            <div className="flex-1 text-sm font-medium leading-relaxed">
              {toast.message}
            </div>
            {toast.actionLabel && (
              <button
                onClick={() => runToastAction(toast.id)}
                className="shrink-0 px-2 py-0.5 text-xs font-bold uppercase tracking-wide rounded border border-white/30 text-white hover:bg-white/10 transition-colors"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              onClick={() => removeToast(toast.id)}
              className="shrink-0 text-white/50 hover:text-white transition-colors"
            >
              <Icon name="close" className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export default ToastContainer;
