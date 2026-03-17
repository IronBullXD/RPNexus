import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import {
  World,
  WorldEntry,
  WorldEntryCategory,
  ValidationIssue,
  ContentSuggestion,
  WorldCoherenceReport,
} from "../types";
import { Icon } from "./Icon";
import { motion, AnimatePresence } from "framer-motion";
import { WORLD_CATEGORIES } from "../constants";
import { useUIStore } from "../store/stores/uiStore";
import { useSettingsStore } from "../store/stores/settingsStore";
import { Tooltip } from "./Tooltip";
import {
  validateWorld,
  runAiAnalysis,
} from "../services/worldValidationService";
import ValidationResultsPanel from "./ValidationResultsPanel";
import { LLMProvider } from "../types";
import { useVirtualScroll } from "../hooks/useVirtualScroll";
import { generateContentSuggestions } from "../services/worldSuggestionService";
import { useToastStore } from "../store/stores/toastStore";

interface WorldEditorPageProps {
  world: Partial<World> | null;
  onSave: (world: World) => void;
  onClose: () => void;
  disableEntranceAnimation?: boolean;
}

const categoryIcons: Record<WorldEntryCategory, string> = {
  [WorldEntryCategory.CHARACTER]: "character",
  [WorldEntryCategory.LOCATION]: "map-pin",
  [WorldEntryCategory.ITEM]: "cube",
  [WorldEntryCategory.FACTION]: "shield",
  [WorldEntryCategory.LORE]: "book-open",
  [WorldEntryCategory.EVENT]: "calendar",
  [WorldEntryCategory.WORLD]: "globe",
  [WorldEntryCategory.MONSTER_CREATURE]: "bug",
  [WorldEntryCategory.ORGANIZATION]: "users-2",
};

const categoryOptions = Object.values(WorldEntryCategory);

const cloneEntries = (entries: WorldEntry[] = []): WorldEntry[] =>
  entries.map((entry) => ({ ...entry, keys: [...(entry.keys || [])] }));

const isWorldEntryCategory = (value: string): value is WorldEntryCategory =>
  categoryOptions.includes(value as WorldEntryCategory);

const INPUT_CLASS =
  "w-full rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none transition-all placeholder:text-zinc-600 focus:border-white/20 focus:ring-1 focus:ring-white/10";

const CustomCheckbox: React.FC<{
  checked: boolean;
  onChange: (
    e: React.ChangeEvent<HTMLInputElement> | React.MouseEvent,
  ) => void;
  indeterminate?: boolean;
  id: string;
  label?: string;
}> = ({ checked, onChange, indeterminate = false, id, label }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
        <input
          ref={ref}
          type="checkbox"
          id={id}
          checked={checked}
          onChange={onChange}
          className="h-4 w-4 cursor-pointer appearance-none rounded border border-white/[0.14] bg-black/40 transition-colors checked:border-crimson-500 checked:bg-crimson-500 focus:outline-none"
        />
        {checked && !indeterminate && (
          <Icon
            name="checkmark"
            className="pointer-events-none absolute h-2.5 w-2.5 text-white"
          />
        )}
        {indeterminate && (
          <div className="pointer-events-none absolute h-0.5 w-2 rounded-sm bg-white" />
        )}
      </div>
      {label && (
        <label
          htmlFor={id}
          className="cursor-pointer text-xs font-semibold text-zinc-500"
        >
          {label}
        </label>
      )}
    </div>
  );
};

const EntryListItem = React.memo(
  ({
    entry,
    isActive,
    onSelect,
    onDelete,
    isSelected,
    onToggleSelect,
  }: {
    entry: WorldEntry;
    isActive: boolean;
    onSelect: (id: string) => void;
    onDelete: (e: React.MouseEvent, id: string, name: string) => void;
    isSelected: boolean;
    onToggleSelect: (id: string) => void;
  }) => {
    const handleSelect = useCallback(
      () => onSelect(entry.id),
      [onSelect, entry.id],
    );
    const handleDelete = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        onDelete(e, entry.id, entry.name || "Unnamed Entry");
      },
      [onDelete, entry.id, entry.name],
    );
    const handleToggle = useCallback(
      (e: React.MouseEvent | React.ChangeEvent) => {
        e.stopPropagation();
        onToggleSelect(entry.id);
      },
      [onToggleSelect, entry.id],
    );

    return (
      <div
        className={`group flex h-full w-full items-center rounded-lg border transition-all duration-100 ${
          isActive
            ? "border-crimson-500/40 bg-crimson-950/25"
            : isSelected
              ? "border-white/[0.10] bg-white/[0.04]"
              : "border-transparent bg-transparent hover:border-white/[0.07] hover:bg-white/[0.03]"
        }`}
      >
        <div className="cursor-pointer pl-2.5 pr-1.5" onClick={handleToggle}>
          <CustomCheckbox
            id={`select-entry-${entry.id}`}
            checked={isSelected}
            onChange={() => {}}
          />
        </div>
        <button
          id={`entry-list-item-${entry.id}`}
          type="button"
          onClick={handleSelect}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-2.5"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                isActive
                  ? "border-crimson-600/60 bg-crimson-900/40 text-crimson-300"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-500"
              }`}
            >
              <Icon
                name={
                  categoryIcons[entry.category || WorldEntryCategory.LORE] ||
                  "book-open"
                }
                className="h-3 w-3"
              />
            </span>
            <div className="min-w-0">
              <p
                className={`truncate text-xs font-semibold ${
                  isActive ? "text-crimson-200" : "text-zinc-300"
                }`}
              >
                {entry.name || "Unnamed Entry"}
              </p>
              <p className="truncate text-[10px] text-zinc-600">
                {(entry.keys || []).length} keyword
                {(entry.keys || []).length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!entry.enabled && (
              <Icon
                name="minus-square"
                className="h-3.5 w-3.5 text-zinc-600"
              />
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="rounded p-1 text-zinc-600 opacity-0 transition-opacity hover:bg-red-500/10 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
              aria-label={`Delete ${entry.name || "Unnamed Entry"}`}
            >
              <Icon name="delete" className="h-3.5 w-3.5" />
            </button>
          </div>
        </button>
      </div>
    );
  },
);
EntryListItem.displayName = "EntryListItem";

const ToggleRow: React.FC<{
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  accent?: "crimson" | "amber";
  onChange: (checked: boolean) => void;
}> = ({ id, label, description, checked, accent = "crimson", onChange }) => (
  <label
    htmlFor={id}
    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-all ${
      checked
        ? accent === "amber"
          ? "border-amber-500/30 bg-amber-950/20"
          : "border-crimson-500/30 bg-crimson-950/20"
        : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.12]"
    }`}
  >
    <div>
      <p className="text-xs font-semibold text-zinc-200">{label}</p>
      {description && (
        <p className="mt-0.5 text-[10px] text-zinc-600">{description}</p>
      )}
    </div>
    <div className="relative shrink-0">
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <div
        className={`h-5 w-9 rounded-full border transition-colors ${
          checked
            ? accent === "amber"
              ? "border-amber-500/60 bg-amber-500"
              : "border-crimson-500/60 bg-crimson-500"
            : "border-white/10 bg-white/10"
        }`}
      />
      <div
        className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-4" : ""
        }`}
      />
    </div>
  </label>
);

interface EntryEditorProps {
  entry: WorldEntry;
  allEntries: WorldEntry[];
  onEntryChange: <K extends keyof WorldEntry>(
    id: string,
    field: K,
    value: WorldEntry[K],
  ) => void;
}

const EntryInspectorPanel = React.memo(function EntryInspectorPanel({
  entry,
  allEntries,
  onEntryChange,
}: EntryEditorProps) {
  const keyInputRef = useRef<HTMLInputElement>(null);

  const linkedEntries: WorldEntry[] = useMemo(() => {
    const linked = new Map<string, WorldEntry>();
    const currentContent = (entry.content || "").toLowerCase();
    if (!currentContent) return [];
    for (const otherEntry of allEntries) {
      if (
        otherEntry.id === entry.id ||
        !otherEntry.keys ||
        otherEntry.keys.length === 0
      ) {
        continue;
      }
      for (const key of otherEntry.keys) {
        if (key.trim().length < 2) continue;
        try {
          const escapedKey = key.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
          const regex = new RegExp(`(?<!\\w)${escapedKey}(?!\\w)`, "gi");
          if (currentContent.match(regex)) {
            linked.set(otherEntry.id, otherEntry);
            break;
          }
        } catch {
          // Ignore invalid keyword patterns while scanning cross references.
        }
      }
    }
    return Array.from(linked.values());
  }, [entry.id, entry.content, allEntries]);

  const duplicateKeywords = useMemo(() => {
    const duplicates: { keyword: string; entries: string[] }[] = [];
    if (!entry.keys || entry.keys.length === 0) return duplicates;
    const keywordMap = new Map<string, string[]>();
    for (const otherEntry of allEntries) {
      if (otherEntry.id === entry.id) continue;
      for (const key of otherEntry.keys || []) {
        if (typeof key === "string") {
          const lowerKey = key.toLowerCase().trim();
          if (lowerKey) {
            if (!keywordMap.has(lowerKey)) keywordMap.set(lowerKey, []);
            keywordMap.get(lowerKey)!.push(otherEntry.name || "Unnamed");
          }
        }
      }
    }
    for (const key of new Set(entry.keys)) {
      if (typeof key === "string") {
        const lowerKey = key.toLowerCase().trim();
        if (lowerKey && keywordMap.has(lowerKey)) {
          duplicates.push({
            keyword: key,
            entries: [...new Set(keywordMap.get(lowerKey)!)],
          });
        }
      }
    }
    return duplicates;
  }, [entry.id, entry.keys, allEntries]);

  const processAndAddKeywords = useCallback(() => {
    const inputEl = keyInputRef.current;
    if (!inputEl || !inputEl.value.trim()) return;
    const currentKeys: string[] = entry.keys || [];
    const lowerKeys = currentKeys.map((k) => k.toLowerCase());
    const newKeys = inputEl.value
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)
      .filter((k) => !lowerKeys.includes(k.toLowerCase()));
    if (newKeys.length > 0) {
      onEntryChange(entry.id, "keys", [...currentKeys, ...newKeys]);
    }
    inputEl.value = "";
  }, [entry.id, entry.keys, onEntryChange]);

  const handleRemoveKeyword = useCallback(
    (keyToRemove: string) => {
      onEntryChange(
        entry.id,
        "keys",
        (entry.keys || []).filter((k) => k !== keyToRemove),
      );
    },
    [entry.id, entry.keys, onEntryChange],
  );

  const handleKeyInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "," || e.key === "Enter") {
        e.preventDefault();
        processAndAddKeywords();
      }
      if (
        e.key === "Backspace" &&
        keyInputRef.current?.value === "" &&
        (entry.keys || []).length > 0
      ) {
        handleRemoveKeyword(entry.keys![entry.keys!.length - 1]);
      }
    },
    [processAndAddKeywords, handleRemoveKeyword, entry.keys],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const pastedText = e.clipboardData.getData("text");
      const currentKeys: string[] = entry.keys || [];
      const lowerKeys = currentKeys.map((k) => k.toLowerCase());
      const pastedKeys = pastedText
        .split(/,|\n/)
        .map((k) => k.trim())
        .filter(Boolean)
        .filter((k) => !lowerKeys.includes(k.toLowerCase()));
      if (pastedKeys.length > 0) {
        onEntryChange(entry.id, "keys", [...currentKeys, ...pastedKeys]);
      }
      if (keyInputRef.current) keyInputRef.current.value = "";
    },
    [entry.id, entry.keys, onEntryChange],
  );

  const InspectorSection: React.FC<{
    title: string;
    icon: string;
    children: React.ReactNode;
  }> = ({ title, icon, children }) => (
    <section className="space-y-2.5">
      <h4 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">
        <Icon name={icon} className="h-3 w-3" />
        {title}
      </h4>
      {children}
    </section>
  );

  return (
    <div className="space-y-5 p-4">
      <InspectorSection title="Status" icon="settings">
        <ToggleRow
          id={`entry-enabled-${entry.id}`}
          label="Enabled"
          description="Include in active context injection"
          checked={entry.enabled}
          onChange={(v) => onEntryChange(entry.id, "enabled", v)}
        />
        <ToggleRow
          id={`entry-always-active-${entry.id}`}
          label="Always Active"
          description="Inject regardless of keywords"
          checked={!!entry.isAlwaysActive}
          accent="amber"
          onChange={(v) => onEntryChange(entry.id, "isAlwaysActive", v)}
        />
      </InspectorSection>

      <div className="border-t border-white/[0.05]" />

      <InspectorSection title="Category" icon="edit">
        <select
          value={entry.category || ""}
          onChange={(e) => {
            const v = e.target.value;
            onEntryChange(
              entry.id,
              "category",
              isWorldEntryCategory(v) ? v : undefined,
            );
          }}
          className={INPUT_CLASS}
        >
          <option value="">(No Category)</option>
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </InspectorSection>

      <div className="border-t border-white/[0.05]" />

      <InspectorSection title="Keywords" icon="send">
        <div
          onClick={() => keyInputRef.current?.focus()}
          className="flex cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 p-2 focus-within:border-white/20 focus-within:ring-1 focus-within:ring-white/10"
        >
          {(entry.keys || []).map((key) => (
            <div
              key={key}
              className="flex items-center gap-1 rounded-md border border-crimson-700/40 bg-crimson-950/40 py-0.5 pl-2 pr-1"
            >
              <span className="text-[11px] text-crimson-300">{key}</span>
              <button
                type="button"
                onClick={() => handleRemoveKeyword(key)}
                className="rounded-full p-0.5 hover:bg-crimson-700/50"
                aria-label={`Remove ${key}`}
              >
                <Icon
                  name="close"
                  className="h-2.5 w-2.5 text-crimson-300"
                />
              </button>
            </div>
          ))}
          <input
            ref={keyInputRef}
            type="text"
            onKeyDown={handleKeyInputKeyDown}
            onPaste={handlePaste}
            className="min-w-[100px] flex-grow bg-transparent text-xs text-zinc-200 outline-none placeholder:text-zinc-600"
            placeholder="Add keywords..."
          />
        </div>
        {duplicateKeywords.length > 0 && (
          <div className="space-y-1">
            {duplicateKeywords.map((dup) => (
              <p
                key={dup.keyword}
                className="flex items-start gap-1.5 text-[11px] text-amber-400"
              >
                <Icon
                  name="alert-triangle"
                  className="mt-0.5 h-3 w-3 shrink-0"
                />
                <span>
                  <strong>{dup.keyword}</strong> also in{" "}
                  {dup.entries.join(", ")}
                </span>
              </p>
            ))}
          </div>
        )}
      </InspectorSection>

      {linkedEntries.length > 0 && (
        <>
          <div className="border-t border-white/[0.05]" />
          <InspectorSection title="Linked Lore" icon="book-open">
            <div className="flex flex-wrap gap-1.5">
              {linkedEntries.map((linked) => (
                <div
                  key={linked.id}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-400"
                >
                  <Icon
                    name={
                      categoryIcons[
                        linked.category || WorldEntryCategory.LORE
                      ] || "book-open"
                    }
                    className="h-3 w-3 shrink-0 text-zinc-600"
                  />
                  <span className="max-w-[120px] truncate">
                    {linked.name || "Unnamed"}
                  </span>
                </div>
              ))}
            </div>
          </InspectorSection>
        </>
      )}
    </div>
  );
});
EntryInspectorPanel.displayName = "EntryInspectorPanel";

const SuggestionsPanel: React.FC<{
  suggestions: ContentSuggestion[];
  onClose: () => void;
  onSelectEntry: (entryId: string) => void;
  onApplyFix: (suggestion: ContentSuggestion) => void;
  worldName: string;
  entries: WorldEntry[];
}> = ({
  suggestions,
  onClose,
  onSelectEntry,
  onApplyFix,
  worldName,
  entries,
}) => {
  const entryNameMap = useMemo(
    () => new Map(entries.map((e) => [e.id, e.name || "Unnamed Entry"])),
    [entries],
  );

  const suggestionMeta: Record<
    ContentSuggestion["type"],
    { icon: string; color: string; title: string }
  > = {
    cross_reference_suggestion: {
      icon: "alert-triangle",
      color: "text-amber-400",
      title: "Cross-Reference Suggestions",
    },
    incomplete_entry: {
      icon: "lightbulb",
      color: "text-sky-400",
      title: "Incomplete Entries",
    },
    expansion: {
      icon: "sparkles",
      color: "text-emerald-400",
      title: "Expansion Ideas",
    },
    contradiction: {
      icon: "zap",
      color: "text-violet-400",
      title: "Potential Contradictions",
    },
    keyword_suggestion: {
      icon: "sparkles",
      color: "text-emerald-400",
      title: "Keyword Suggestions",
    },
  };

  const grouped = suggestions.reduce(
    (acc, s) => {
      if (!acc[s.type]) acc[s.type] = [];
      acc[s.type].push(s);
      return acc;
    },
    {} as Record<ContentSuggestion["type"], ContentSuggestion[]>,
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 12, opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggestions-panel-title"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-2 text-emerald-300">
              <Icon name="sparkles" className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="suggestions-panel-title"
                className="text-sm font-semibold text-zinc-100"
              >
                AI Suggestions
              </h2>
              <p className="text-[11px] text-zinc-500">For "{worldName}"</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 hover:border-white/20 hover:text-zinc-200"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </header>
        <main className="custom-scrollbar flex-1 overflow-y-auto p-5">
          {suggestions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/20 p-5">
                <Icon
                  name="shield-check"
                  className="h-8 w-8 text-emerald-400"
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-zinc-300">
                Looks good!
              </p>
              <p className="mt-1 text-xs text-zinc-600">
                No improvement suggestions found.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {(Object.keys(grouped) as ContentSuggestion["type"][]).map(
                (type) => (
                  <div key={type}>
                    <h3
                      className={`mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] ${suggestionMeta[type].color}`}
                    >
                      <Icon
                        name={suggestionMeta[type].icon}
                        className="h-3.5 w-3.5"
                      />
                      {suggestionMeta[type].title} ({grouped[type].length})
                    </h3>
                    <div className="space-y-2 border-l-2 border-white/[0.05] pl-4">
                      {grouped[type].map((suggestion, index) => (
                        <div
                          key={index}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                        >
                          <p className="text-xs text-zinc-300">
                            {suggestion.message}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {suggestion.entryIds.map((id) => (
                              <button
                                key={id}
                                onClick={() => onSelectEntry(id)}
                                className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-white/20 hover:text-zinc-100"
                              >
                                -&gt; {entryNameMap.get(id) || "Unknown"}
                              </button>
                            ))}
                            {(suggestion.type ===
                              "cross_reference_suggestion" &&
                              suggestion.relatedData?.keywordToAdd) ||
                            (suggestion.type === "keyword_suggestion" &&
                              suggestion.relatedData?.keywordsToAdd) ? (
                              <button
                                onClick={() => onApplyFix(suggestion)}
                                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-950/50"
                              >
                                <Icon name="add" className="h-3 w-3" />
                                {suggestion.type === "keyword_suggestion"
                                  ? "Add All Keywords"
                                  : "Add Keyword"}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </main>
      </motion.div>
    </motion.div>
  );
};

const QuickJumpModal = ({
  entries,
  onSelect,
  onClose,
}: {
  entries: WorldEntry[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) => {
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const filteredEntries = useMemo(() => {
    if (!search) return entries;
    const q = search.toLowerCase();
    return entries.filter((e) => e.name?.toLowerCase().includes(q));
  }, [search, entries]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-10 flex justify-center bg-black/70 pt-12 backdrop-blur-sm sm:pt-16"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -12, opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump to entry"
        className="mx-4 flex h-fit max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-white/[0.12] bg-[#1a1a1a] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-white/[0.06] p-3">
          <div className="relative">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600"
            />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Jump to entry…"
              className="w-full rounded-lg border border-white/[0.08] bg-black/40 py-2 pl-9 pr-3 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-white/20"
            />
          </div>
        </div>
        <div className="custom-scrollbar flex-1 overflow-y-auto p-2">
          {filteredEntries.length > 0 ? (
            filteredEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelect(entry.id)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-zinc-300 transition-colors hover:bg-white/[0.05] hover:text-zinc-100"
              >
                <Icon
                  name={
                    categoryIcons[entry.category || WorldEntryCategory.LORE] ||
                    "book-open"
                  }
                  className="h-3.5 w-3.5 shrink-0 text-zinc-600"
                />
                {entry.name || "Unnamed Entry"}
              </button>
            ))
          ) : (
            <p className="px-3 py-4 text-sm text-zinc-600">No entries match.</p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

const ListHeader: React.FC<{
  label: string;
  icon: string;
  color: string;
}> = ({ label, icon }) => (
  <div className="flex h-full items-center gap-1.5 px-2">
    <Icon name={icon} className="h-3 w-3 text-zinc-700" />
    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-700">
      {label}
    </span>
  </div>
);

const LoadingOverlay: React.FC<{ icon: string; message: string }> = ({
  icon,
  message,
}) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-black/80 backdrop-blur-sm"
  >
    <Icon name={icon} className="h-10 w-10 animate-spin text-crimson-400" />
    <p className="text-sm font-semibold text-zinc-300">{message}</p>
  </motion.div>
);

const WorldEditorPage: React.FC<WorldEditorPageProps> = ({
  world,
  onSave,
  onClose,
  disableEntranceAnimation = false,
}) => {
  const requestConfirmation = useUIStore((state) => state.requestConfirmation);
  const addToast = useToastStore((state) => state.addToast);
  const settings = useSettingsStore((state) => state.settings);

  const [formData, setFormData] = useState<Partial<World>>({
    name: "",
    avatar: "",
    description: "",
    entries: [],
    tags: [],
    category: "",
  });
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const entryListRef = useRef<HTMLDivElement>(null);
  const [entrySearch, setEntrySearch] = useState("");
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
    [],
  );
  const [coherenceReport, setCoherenceReport] =
    useState<WorldCoherenceReport | null>(null);
  const [isValidationPanelOpen, setIsValidationPanelOpen] = useState(false);
  const [includeAiCheck, setIncludeAiCheck] = useState(false);
  const [isCheckingConsistency, setIsCheckingConsistency] = useState(false);
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const [isSuggestionsPanelOpen, setIsSuggestionsPanelOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<ContentSuggestion[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    if (world) {
      let processedEntries = world.entries;
      const legacyContent = (world as { content?: unknown }).content;
      if (typeof legacyContent === "string" && !world.entries) {
        processedEntries = [
          {
            id: crypto.randomUUID(),
            name: world.name ? `${world.name} General` : "General Lore",
            keys: world.name ? [world.name.toLowerCase(), "general"] : ["general"],
            content: legacyContent,
            enabled: true,
            isAlwaysActive: true,
            category: WorldEntryCategory.LORE,
          },
        ];
      }
      if (processedEntries) {
        processedEntries = processedEntries.map((e) => ({
          ...e,
          id: e.id || crypto.randomUUID(),
        }));
      }
      setFormData({
        tags: [],
        category: WORLD_CATEGORIES[5],
        ...world,
        entries: processedEntries,
      });
      if (processedEntries && processedEntries.length > 0) {
        setActiveEntryId(processedEntries[0].id);
      } else {
        setActiveEntryId(null);
      }
    }
    setIsValidationPanelOpen(false);
    setValidationIssues([]);
  }, [world]);

  useEffect(() => {
    if (activeEntryId) {
      queueMicrotask(() => {
        const el = document.getElementById(`entry-list-item-${activeEntryId}`);
        if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    }
  }, [activeEntryId]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData((p) => ({ ...p, [e.target.name]: e.target.value })),
    [],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.[0]) {
        const reader = new FileReader();
        reader.onloadend = () =>
          setFormData((p) => ({ ...p, avatar: reader.result as string }));
        reader.readAsDataURL(e.target.files[0]);
      }
    },
    [],
  );

  const handleEntryChange = useCallback(
    <K extends keyof WorldEntry>(id: string, field: K, value: WorldEntry[K]) => {
      setFormData((prev) => ({
        ...prev,
        entries: (prev.entries || []).map((e): WorldEntry =>
          e.id === id ? { ...e, [field]: value } : e,
        ),
      }));
    },
    [],
  );

  const handleAddNewEntry = useCallback(() => {
    const newEntry: WorldEntry = {
      id: crypto.randomUUID(),
      name: "New Entry",
      keys: [],
      content: "",
      enabled: true,
      isAlwaysActive: false,
    };
    setFormData((prev) => ({
      ...prev,
      entries: [...(prev.entries || []), newEntry],
    }));
    setActiveEntryId(newEntry.id);
  }, []);

  const handleSelectEntry = useCallback((id: string) => setActiveEntryId(id), []);

  const handleDeleteEntry = useCallback(
    (e: React.MouseEvent, entryId: string, entryName: string) => {
      e.stopPropagation();
      requestConfirmation(
        () => {
          const previousEntries = cloneEntries(formData.entries || []);
          const previousActiveEntryId = activeEntryId;
          setFormData((prev) => {
            const newEntries = (prev.entries || []).filter(
              (entry) => entry.id !== entryId,
            );
            setActiveEntryId((cur) =>
              cur === entryId ? (newEntries.length > 0 ? newEntries[0].id : null) : cur,
            );
            return { ...prev, entries: newEntries };
          });
          addToast(`Deleted "${entryName || "Unnamed Entry"}".`, "warning", 9000, {
            actionLabel: "Undo",
            onAction: () => {
              setFormData((prev) => ({ ...prev, entries: previousEntries }));
              setActiveEntryId(previousActiveEntryId);
            },
          });
        },
        "Delete Entry",
        `Delete "${entryName || "Unnamed Entry"}"?`,
        "Delete",
        "danger",
      );
    },
    [requestConfirmation, formData.entries, activeEntryId, addToast],
  );

  const handleAddTag = useCallback(() => {
    const input = tagInputRef.current;
    const currentTags = formData.tags || [];
    if (!input || !input.value.trim()) return;
    const newTags = input.value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .filter((t) => !currentTags.includes(t));
    if (newTags.length > 0) {
      setFormData((prev) => ({ ...prev, tags: [...(prev.tags || []), ...newTags] }));
    }
    input.value = "";
  }, [formData.tags]);

  const handleRemoveTag = useCallback((tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: (prev.tags || []).filter((t) => t !== tagToRemove),
    }));
  }, []);

  const handleTagInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        handleAddTag();
      }
      if (
        e.key === "Backspace" &&
        tagInputRef.current?.value === "" &&
        (formData.tags || []).length > 0
      ) {
        handleRemoveTag(formData.tags![formData.tags!.length - 1]);
      }
    },
    [handleAddTag, handleRemoveTag, formData.tags],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const finalEntries = (formData.entries || []).map((entry) => ({
        ...entry,
        keys: (entry.keys || []).map((k) => k.trim()).filter(Boolean),
      }));
      const worldToSave: World = {
        id: formData.id || crypto.randomUUID(),
        name: formData.name || "Unnamed World",
        description: formData.description || "",
        avatar: formData.avatar,
        entries: finalEntries,
        category: formData.category,
        tags: formData.tags,
        createdAt: formData.createdAt,
        lastModified: formData.lastModified,
      };
      onSave(worldToSave);
    },
    [formData, onSave],
  );

  const filteredEntries = useMemo(() => {
    if (!entrySearch) return formData.entries || [];
    const q = entrySearch.toLowerCase();
    return (formData.entries || []).filter(
      (e) =>
        (e.name || "").toLowerCase().includes(q) ||
        (e.keys || []).some(
          (k) => typeof k === "string" && k.toLowerCase().includes(q),
        ),
    );
  }, [formData.entries, entrySearch]);

  const handleToggleEntrySelection = useCallback((entryId: string) => {
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      if (next.has(entryId)) {
        next.delete(entryId);
      } else {
        next.add(entryId);
      }
      return next;
    });
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    if (selectedEntryIds.size === filteredEntries.length) {
      setSelectedEntryIds(new Set());
    } else {
      setSelectedEntryIds(new Set(filteredEntries.map((e) => e.id)));
    }
  }, [selectedEntryIds.size, filteredEntries]);

  const handleBulkEnable = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      entries: (prev.entries || []).map((e) =>
        selectedEntryIds.has(e.id) ? { ...e, enabled: true } : e,
      ),
    }));
    setSelectedEntryIds(new Set());
  }, [selectedEntryIds]);

  const handleBulkDisable = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      entries: (prev.entries || []).map((e) =>
        selectedEntryIds.has(e.id) ? { ...e, enabled: false } : e,
      ),
    }));
    setSelectedEntryIds(new Set());
  }, [selectedEntryIds]);

  const handleBulkDelete = useCallback(() => {
    requestConfirmation(
      () => {
        const previousEntries = cloneEntries(formData.entries || []);
        const previousActiveEntryId = activeEntryId;
        const previousSelection = new Set(selectedEntryIds);
        setFormData((prev) => {
          const newEntries = (prev.entries || []).filter(
            (e) => !selectedEntryIds.has(e.id),
          );
          if (activeEntryId && selectedEntryIds.has(activeEntryId)) {
            setActiveEntryId(newEntries[0]?.id || null);
          }
          return { ...prev, entries: newEntries };
        });
        setSelectedEntryIds(new Set());
        addToast(
          `${selectedEntryIds.size} entr${
            selectedEntryIds.size === 1 ? "y" : "ies"
          } deleted.`,
          "warning",
          9000,
          {
            actionLabel: "Undo",
            onAction: () => {
              setFormData((prev) => ({ ...prev, entries: previousEntries }));
              setActiveEntryId(previousActiveEntryId);
              setSelectedEntryIds(previousSelection);
            },
          },
        );
      },
      "Delete Selected Entries",
      `Delete ${selectedEntryIds.size} entries? This cannot be undone.`,
      "Delete",
      "danger",
    );
  }, [
    requestConfirmation,
    selectedEntryIds,
    activeEntryId,
    formData.entries,
    addToast,
  ]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !isValidationPanelOpen &&
        !isCheckingConsistency &&
        !isQuickJumpOpen
      ) {
        onClose();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setIsQuickJumpOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [onClose, isValidationPanelOpen, isCheckingConsistency, isQuickJumpOpen]);

  const handleValidate = useCallback(async () => {
    const currentWorld = formData as World;
    const localIssues = validateWorld(currentWorld);
    let allIssues = [...localIssues];
    setCoherenceReport(null);
    if (includeAiCheck) {
      setIsCheckingConsistency(true);
      try {
        const { provider, apiKeys, models } = settings;
        const apiKey =
          provider === LLMProvider.GEMINI
            ? process.env.API_KEY || ""
            : apiKeys[provider];
        const model = models?.[provider];
        if (!model || !apiKey) {
          throw new Error(`API key or model not configured for ${provider}.`);
        }
        const aiReport = await runAiAnalysis({
          world: currentWorld,
          provider,
          apiKey,
          model,
        });
        allIssues = [...allIssues, ...aiReport.issues];
        setCoherenceReport(aiReport.coherence || null);
      } catch (error) {
        allIssues.push({
          type: "Contradiction",
          severity: "error",
          message: `AI check failed: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
          entryIds: [],
        });
      } finally {
        setIsCheckingConsistency(false);
      }
    }
    setValidationIssues(allIssues);
    setIsValidationPanelOpen(true);
  }, [formData, includeAiCheck, settings]);

  const handleSelectEntryFromIssue = useCallback((entryId: string) => {
    setActiveEntryId(entryId);
    setIsValidationPanelOpen(false);
  }, []);

  const handleAnalyzeWorld = useCallback(async () => {
    setIsAnalyzing(true);
    setSuggestions([]);
    try {
      const { provider, apiKeys, models } = settings;
      const apiKey =
        provider === LLMProvider.GEMINI
          ? process.env.API_KEY || ""
          : apiKeys[provider];
      const model = models?.[provider];
      if (!model || (provider !== LLMProvider.GEMINI && !apiKey)) {
        throw new Error(`API key or model not configured for ${provider}.`);
      }
      const generatedSuggestions = await generateContentSuggestions({
        world: formData as World,
        provider,
        apiKey,
        model,
      });
      setSuggestions(generatedSuggestions);
      setIsSuggestionsPanelOpen(true);
    } catch (error) {
      setSuggestions([
        {
          type: "expansion",
          message: `AI analysis failed: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
          entryIds: [],
        },
      ]);
      setIsSuggestionsPanelOpen(true);
    } finally {
      setIsAnalyzing(false);
    }
  }, [formData, settings]);

  const handleSelectEntryFromSuggestion = useCallback((entryId: string) => {
    setActiveEntryId(entryId);
    setIsSuggestionsPanelOpen(false);
  }, []);

  const handleApplySuggestion = useCallback(
    (suggestion: ContentSuggestion) => {
      if (
        suggestion.type === "cross_reference_suggestion" &&
        suggestion.relatedData?.keywordToAdd
      ) {
        const entryId = suggestion.entryIds[0];
        const keyword = suggestion.relatedData.keywordToAdd;
        if (entryId && keyword) {
          const entry = formData.entries?.find((e) => e.id === entryId);
          if (entry) {
            handleEntryChange(entryId, "keys", [...(entry.keys || []), keyword]);
            setSuggestions((prev) => prev.filter((s) => s !== suggestion));
          }
        }
      } else if (
        suggestion.type === "keyword_suggestion" &&
        suggestion.relatedData?.keywordsToAdd
      ) {
        const entryId = suggestion.entryIds[0];
        const keywords = suggestion.relatedData.keywordsToAdd;
        if (entryId && keywords) {
          const entry = formData.entries?.find((e) => e.id === entryId);
          if (entry) {
            const existingKeys = new Set(
              (entry.keys || []).map((k) => k.toLowerCase()),
            );
            const newKeys = keywords.filter(
              (k) => !existingKeys.has(k.toLowerCase()),
            );
            if (newKeys.length > 0) {
              handleEntryChange(entryId, "keys", [
                ...(entry.keys || []),
                ...newKeys,
              ]);
            }
            setSuggestions((prev) => prev.filter((s) => s !== suggestion));
          }
        }
      }
    },
    [formData.entries, handleEntryChange],
  );

  const activeEntry = useMemo(
    () => formData.entries?.find((e) => e.id === activeEntryId),
    [formData.entries, activeEntryId],
  );
  const ITEM_HEIGHT = 52;

  type ListItem =
    | {
        type: "header";
        id: string;
        label: string;
        icon: string;
        color: string;
      }
    | { type: "entry"; data: WorldEntry };

  const displayList = useMemo<ListItem[]>(() => {
    const list: ListItem[] = [];
    const UNCAT = "(No Category)";
    const grouped: Record<string, WorldEntry[]> = {};
    filteredEntries.forEach((e) => {
      const cat = e.category || UNCAT;
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(e);
    });
    Object.entries(grouped)
      .sort(([aCat], [bCat]) => {
        if (aCat === UNCAT) return 1;
        if (bCat === UNCAT) return -1;
        const aIdx = isWorldEntryCategory(aCat)
          ? categoryOptions.indexOf(aCat)
          : -1;
        const bIdx = isWorldEntryCategory(bCat)
          ? categoryOptions.indexOf(bCat)
          : -1;
        return aIdx - bIdx;
      })
      .forEach(([cat, entries]) => {
        list.push({
          type: "header",
          id: `header-cat-${cat}`,
          label: cat,
          icon: categoryIcons[cat as WorldEntryCategory] || "book-open",
          color: "text-zinc-600",
        });
        entries.forEach((e) => list.push({ type: "entry", data: e }));
      });
    return list;
  }, [filteredEntries]);

  const { handleScroll, virtualItems, totalHeight } = useVirtualScroll({
    items: displayList,
    itemHeight: ITEM_HEIGHT,
    containerRef: entryListRef,
  });
  const allEntriesSelected =
    filteredEntries.length > 0 && selectedEntryIds.size === filteredEntries.length;
  const isIndeterminate =
    selectedEntryIds.size > 0 && !allEntriesSelected;
  const totalEntries = formData.entries?.length || 0;
  const wordCount = activeEntry?.content?.trim()
    ? activeEntry.content.trim().split(/\s+/).length
    : 0;

  return (
    <>
      <motion.div
        initial={disableEntranceAnimation ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={
            disableEntranceAnimation
              ? {
                  opacity: 0,
                  y: 26,
                  scale: 0.968,
                  filter: "blur(14px)",
                }
              : { y: 16, opacity: 0 }
          }
          animate={{
            y: 0,
            opacity: 1,
            scale: 1,
            filter: "blur(0px)",
          }}
          exit={{ y: 12, opacity: 0 }}
          transition={{
            duration: disableEntranceAnimation ? 0.34 : 0.2,
            ease: disableEntranceAnimation ? [0.16, 1, 0.3, 1] : "easeOut",
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="world-editor-title"
          className="relative flex max-h-[95vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] shadow-[0_40px_100px_rgb(0_0_0_/_0.85)]"
          style={{ transformPerspective: 1400, transformOrigin: "50% 18%" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div id="world-editor-title" className="flex items-center gap-2 text-sm">
                <span className="text-zinc-600">Worlds</span>
                <span className="text-zinc-700">/</span>
                <span className="max-w-[40vw] truncate font-semibold text-zinc-100">
                  {formData.name || "New World"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[10px] text-zinc-500">
                  {totalEntries} entr{totalEntries !== 1 ? "ies" : "y"}
                </span>
                {formData.category && (
                  <span className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[10px] text-zinc-500">
                    {formData.category}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close editor"
              className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </header>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              className="grid min-h-0 flex-1 overflow-hidden"
              style={{
                gridTemplateColumns:
                  "minmax(260px,1fr) minmax(480px,2.5fr) minmax(260px,1fr)",
              }}
            >
              <aside className="flex min-h-0 flex-col border-r border-white/[0.06] bg-black/20">
                <div className="shrink-0 border-b border-white/[0.06]">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="group relative block w-full overflow-hidden bg-white/[0.02] transition-colors hover:bg-white/[0.04]"
                      aria-label="Change world avatar"
                    >
                      {formData.avatar ? (
                        <img
                          src={formData.avatar}
                          alt={formData.name || "World"}
                          className="h-28 w-full object-cover opacity-60 transition-opacity group-hover:opacity-70"
                        />
                      ) : (
                        <div className="flex h-28 w-full flex-col items-center justify-center gap-2">
                          <Icon
                            name="import"
                            className="h-6 w-6 text-zinc-700 transition-colors group-hover:text-zinc-500"
                          />
                          <span className="text-[11px] text-zinc-700 transition-colors group-hover:text-zinc-500">
                            Add cover image
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <Icon name="edit" className="h-4 w-4 text-white" />
                        <span className="text-xs font-semibold text-white">
                          {formData.avatar ? "Replace" : "Upload"}
                        </span>
                      </div>
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                    />
                  </div>

                  <div className="space-y-3 p-4">
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                        World Name
                      </p>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2.5 text-sm font-semibold text-zinc-100 outline-none placeholder:text-zinc-600 transition-all focus:border-white/20 focus:ring-1 focus:ring-white/10"
                        placeholder="Name your world..."
                        required
                      />
                    </div>

                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                        Category
                      </p>
                      <input
                        type="text"
                        list="world-categories"
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        className="w-full rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2 text-xs text-zinc-300 outline-none placeholder:text-zinc-600 transition-all focus:border-white/20 focus:ring-1 focus:ring-white/10"
                        placeholder="e.g. Fantasy, Sci-Fi, Horror..."
                      />
                      <datalist id="world-categories">
                        {WORLD_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                        Summary
                      </p>
                      <textarea
                        name="description"
                        value={formData.description || ""}
                        onChange={handleChange}
                        rows={3}
                        className="w-full resize-none rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2 text-xs leading-relaxed text-zinc-300 outline-none placeholder:text-zinc-600 transition-all focus:border-white/20 focus:ring-1 focus:ring-white/10"
                        placeholder="Short description of this world's premise, setting, and tone..."
                      />
                    </div>

                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                        Tags
                      </p>
                      <div
                        onClick={() => tagInputRef.current?.focus()}
                        className="flex min-h-[36px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 transition-all focus-within:border-white/20 focus-within:ring-1 focus-within:ring-white/10"
                      >
                        {(formData.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.05] py-0.5 pl-2 pr-1"
                          >
                            <span className="text-[11px] text-zinc-400">{tag}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(tag)}
                              className="rounded-full p-0.5 hover:bg-white/10"
                              aria-label={`Remove ${tag}`}
                            >
                              <Icon
                                name="close"
                                className="h-2.5 w-2.5 text-zinc-600"
                              />
                            </button>
                          </span>
                        ))}
                        <input
                          ref={tagInputRef}
                          type="text"
                          onKeyDown={handleTagInputKeyDown}
                          className="min-w-[80px] flex-grow bg-transparent text-[11px] text-zinc-300 outline-none placeholder:text-zinc-600"
                          placeholder={formData.tags?.length ? "" : "Add tags..."}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 space-y-2 border-b border-white/[0.06] p-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Icon
                        name="search"
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600"
                      />
                      <input
                        type="text"
                        value={entrySearch}
                        onChange={(e) => setEntrySearch(e.target.value)}
                        placeholder="Search entries…"
                        className="w-full rounded-lg border border-white/[0.08] bg-black/40 py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-white/20"
                      />
                    </div>
                    <Tooltip content="Quick Jump (⌘K)" position="top">
                      <button
                        type="button"
                        onClick={() => setIsQuickJumpOpen(true)}
                        className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-300"
                      >
                        <Icon name="zap" className="h-4 w-4" />
                      </button>
                    </Tooltip>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddNewEntry}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-crimson-500/40 bg-crimson-600/80 py-2 text-xs font-semibold text-white transition-colors hover:bg-crimson-500"
                  >
                    <Icon name="add" className="h-3.5 w-3.5" /> New Entry
                  </button>
                </div>

                <div className="shrink-0 border-b border-white/[0.06] px-3 py-2">
                  <div className="flex items-center justify-between">
                    <CustomCheckbox
                      id="select-all-entries"
                      checked={allEntriesSelected}
                      indeterminate={isIndeterminate}
                      onChange={handleToggleSelectAll}
                      label="All"
                    />
                    <span className="text-[10px] text-zinc-700">
                      {filteredEntries.length} shown
                    </span>
                  </div>
                </div>

                <div
                  ref={entryListRef}
                  onScroll={handleScroll}
                  className="custom-scrollbar relative min-h-0 flex-1 overflow-y-auto p-2"
                >
                  {displayList.length > 0 ? (
                    <div
                      style={{
                        height: `${totalHeight}px`,
                        position: "relative",
                        width: "100%",
                      }}
                    >
                      {virtualItems.map(({ data: item, style }) => (
                        <div
                          key={item.type === "entry" ? item.data.id : item.id}
                          style={style}
                        >
                          {item.type === "header" ? (
                            <ListHeader
                              label={item.label}
                              icon={item.icon}
                              color={item.color}
                            />
                          ) : (
                            <EntryListItem
                              entry={item.data}
                              isActive={activeEntryId === item.data.id}
                              onSelect={handleSelectEntry}
                              onDelete={handleDeleteEntry}
                              isSelected={selectedEntryIds.has(item.data.id)}
                              onToggleSelect={handleToggleEntrySelection}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <Icon
                        name={entrySearch ? "search" : "book-open"}
                        className="h-8 w-8 text-zinc-700"
                      />
                      <p className="mt-2 text-xs text-zinc-600">
                        {entrySearch ? "No entries match." : "No lore entries yet."}
                      </p>
                    </div>
                  )}
                </div>

                <AnimatePresence>
                  {selectedEntryIds.size > 0 && (
                    <motion.div
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", stiffness: 420, damping: 38 }}
                      className="shrink-0 border-t border-white/[0.06] bg-black/40 p-2.5 backdrop-blur-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-zinc-400">
                          {selectedEntryIds.size} selected
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleBulkEnable}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-950/50"
                          >
                            Enable
                          </button>
                          <button
                            type="button"
                            onClick={handleBulkDisable}
                            className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-950/50"
                          >
                            Disable
                          </button>
                          <button
                            type="button"
                            onClick={handleBulkDelete}
                            className="rounded-lg border border-red-500/30 bg-red-950/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-950/50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </aside>

              <main className="flex min-h-0 flex-col bg-black/10">
                {activeEntry ? (
                  <>
                    <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.06] px-5 py-3.5">
                      <input
                        type="text"
                        value={activeEntry.name || ""}
                        onChange={(e) =>
                          handleEntryChange(activeEntry.id, "name", e.target.value)
                        }
                        className="flex-1 bg-transparent text-sm font-semibold text-zinc-100 outline-none placeholder:text-zinc-600 focus:ring-0"
                        placeholder="Entry Name"
                      />
                      <span className="shrink-0 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[10px] font-mono text-zinc-600">
                        {wordCount} words
                      </span>
                    </div>
                    <div className="relative min-h-0 flex-1 overflow-y-auto">
                      <textarea
                        value={activeEntry.content}
                        onChange={(e) =>
                          handleEntryChange(activeEntry.id, "content", e.target.value)
                        }
                        className="custom-scrollbar absolute inset-0 h-full w-full resize-none border-0 bg-transparent p-5 text-[14px] leading-7 text-zinc-200 placeholder:text-zinc-600 outline-none focus:ring-0"
                        placeholder="Enter lore content here… Markdown for **bold** and _italics_ is supported."
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-6 p-10 text-center">
                    <div className="grid w-full max-w-sm gap-2 opacity-30">
                      {[...Array(3)].map((_, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 rounded-lg border border-dashed border-white/20 px-3 py-2.5"
                        >
                          <div className="h-5 w-5 rounded border border-dashed border-white/20" />
                          <div
                            className="h-2 flex-1 rounded-full bg-white/10"
                            style={{ width: `${70 - i * 15}%` }}
                          />
                          <div className="h-2 w-8 rounded-full bg-white/10" />
                        </div>
                      ))}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-300">
                        No entries yet
                      </p>
                      <p className="mt-1 max-w-[280px] text-xs leading-relaxed text-zinc-600">
                        Lore entries are the building blocks of your world -
                        characters, locations, factions, history, and more.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddNewEntry}
                      className="inline-flex items-center gap-2 rounded-lg border border-crimson-500/40 bg-crimson-600/80 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-crimson-500"
                    >
                      <Icon name="add" className="h-3.5 w-3.5" /> Create First Entry
                    </button>
                    <p className="text-[11px] text-zinc-700">
                      Or use{" "}
                      <button
                        type="button"
                        onClick={handleAddNewEntry}
                        className="text-zinc-500 underline underline-offset-2 transition-colors hover:text-zinc-300"
                      >
                        Cmd/Ctrl+K
                      </button>{" "}
                      to quick-jump once you have entries
                    </p>
                  </div>
                )}
              </main>

              <aside className="custom-scrollbar flex min-h-0 flex-col overflow-y-auto border-l border-white/[0.06] bg-black/20">
                {activeEntry ? (
                  <>
                    <div className="shrink-0 border-b border-white/[0.06] px-4 py-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                        Entry Inspector
                      </p>
                    </div>
                    <EntryInspectorPanel
                      entry={activeEntry}
                      allEntries={formData.entries || []}
                      onEntryChange={handleEntryChange}
                    />
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
                      <Icon name="settings" className="h-4 w-4 text-zinc-700" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-zinc-600">
                        Entry Inspector
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-700">
                        Select an entry to configure its status, category,
                        keywords, and linked lore.
                      </p>
                    </div>
                  </div>
                )}
              </aside>
            </div>

            <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.06] bg-black/20 px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleValidate}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                >
                  <Icon name="shield-check" className="h-3.5 w-3.5" /> Validate
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeWorld}
                  disabled={isAnalyzing}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-wait disabled:opacity-50"
                >
                  <Icon
                    name="sparkles"
                    className={`h-3.5 w-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
                  />
                  {isAnalyzing ? "Analyzing…" : "AI Suggestions"}
                </button>
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-500 transition-colors hover:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={includeAiCheck}
                    onChange={(e) => setIncludeAiCheck(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-white/[0.14] bg-black/40 text-crimson-500 focus:ring-0"
                  />
                  <Icon name="brain" className="h-3 w-3 text-violet-500" />
                  AI Consistency Check
                </label>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-4 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg border border-crimson-500/50 bg-crimson-600 px-4 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-crimson-500"
                >
                  Save World
                </button>
              </div>
            </footer>

            <AnimatePresence>
              {isQuickJumpOpen && (
                <QuickJumpModal
                  entries={formData.entries || []}
                  onSelect={(id) => {
                    setActiveEntryId(id);
                    setIsQuickJumpOpen(false);
                  }}
                  onClose={() => setIsQuickJumpOpen(false)}
                />
              )}
            </AnimatePresence>
          </form>
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {isCheckingConsistency && (
          <LoadingOverlay
            icon="redo"
            message="AI is checking for inconsistencies…"
          />
        )}
        {isAnalyzing && (
          <LoadingOverlay
            icon="sparkles"
            message="AI is analyzing your world…"
          />
        )}
        {isValidationPanelOpen && (
          <ValidationResultsPanel
            issues={validationIssues}
            coherenceReport={coherenceReport}
            onClose={() => setIsValidationPanelOpen(false)}
            onSelectEntry={handleSelectEntryFromIssue}
            worldName={formData.name || "Unnamed World"}
            entries={formData.entries || []}
          />
        )}
        {isSuggestionsPanelOpen && (
          <SuggestionsPanel
            suggestions={suggestions}
            onClose={() => setIsSuggestionsPanelOpen(false)}
            onSelectEntry={handleSelectEntryFromSuggestion}
            onApplyFix={handleApplySuggestion}
            worldName={formData.name || "Unnamed World"}
            entries={formData.entries || []}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default WorldEditorPage;
