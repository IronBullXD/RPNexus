import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icon";

export interface CommandAction {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  keywords?: string[];
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  actions: CommandAction[];
}

const normalize = (value: string) => value.trim().toLowerCase();

const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filteredActions = useMemo(() => {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) {
      return actions;
    }

    return actions.filter((action) => {
      const haystack = [
        action.label,
        action.description || "",
        ...(action.keywords || []),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [actions, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setSelectedIndex(0);
    queueMicrotask(() => inputRef.current?.focus());
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredActions.length > 0
            ? Math.min(prev + 1, filteredActions.length - 1)
            : 0,
        );
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }

      if (e.key === "Enter") {
        const action = filteredActions[selectedIndex];
        if (!action) return;
        e.preventDefault();
        action.run();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredActions, selectedIndex, onClose]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const selected = listRef.current.querySelector(
      `[data-command-index="${selectedIndex}"]`,
    ) as HTMLButtonElement | null;
    selected?.scrollIntoView({ block: "nearest" });
  }, [isOpen, selectedIndex]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: -16, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -8, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="w-full max-w-2xl mx-auto mt-20 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-800">
              <Icon name="search" className="w-4 h-4 text-slate-500" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command..."
                className="w-full bg-transparent border-0 outline-none text-sm text-slate-100 placeholder-slate-500"
              />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 border border-slate-700 px-1.5 py-0.5 rounded">
                Esc
              </span>
            </div>

            <div
              ref={listRef}
              className="max-h-[55vh] overflow-y-auto custom-scrollbar p-2"
            >
              {filteredActions.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-slate-500">
                  No commands found.
                </div>
              ) : (
                filteredActions.map((action, index) => (
                  <button
                    key={action.id}
                    data-command-index={index}
                    onClick={() => {
                      action.run();
                      onClose();
                    }}
                    className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md transition-colors ${
                      index === selectedIndex
                        ? "bg-crimson-600/20 border border-crimson-500/40"
                        : "hover:bg-slate-800/70 border border-transparent"
                    }`}
                  >
                    <Icon
                      name={action.icon || "zap"}
                      className="w-4 h-4 mt-0.5 text-slate-300 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {action.label}
                      </p>
                      {action.description && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          {action.description}
                        </p>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;
