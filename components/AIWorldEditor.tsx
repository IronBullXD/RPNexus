import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { World, WorldEntry, WorldEntryCategory } from "../types";
import { Icon } from "./Icon";
import { motion, AnimatePresence } from "framer-motion";
import { useSettingsStore } from "../store/stores/settingsStore";
import { generateWorldFromConcept, refineWorldWithInstruction } from "../services/llmService";
import { LLMProvider } from "../types";
import { logger } from "../services/logger";
import { Tooltip } from "./Tooltip";

interface AIWorldEditorProps {
  world?: Partial<World> | null;
  onSave: (world: World) => void;
  onClose: () => void;
  disableEntranceAnimation?: boolean;
}

type EditorState = "CONCEPT" | "GENERATING" | "REFINING" | "AI_REFINING";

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

// ─── Design tokens ────────────────────────────────────────────────────────────

// ─── Concept screen ───────────────────────────────────────────────────────────
const ConceptScreen: React.FC<{
  concept: string;
  setConcept: (c: string) => void;
  handleGenerate: () => void;
  error: string | null;
  disabled: boolean;
}> = ({ concept, setConcept, handleGenerate, error, disabled }) => (
  <div className="flex flex-col items-center justify-center h-full p-8 text-center">
    <div className="rounded-2xl border border-violet-500/30 bg-violet-950/20 p-5">
      <Icon name="sparkles" className="h-8 w-8 text-violet-300" />
    </div>
    <h2 className="mt-5 text-lg font-semibold text-zinc-100">Describe Your World</h2>
    <p className="mt-1.5 max-w-md text-sm text-zinc-500">
      Write a concept and the AI will generate characters, locations, and lore you can refine.
    </p>
    <textarea
      value={concept}
      onChange={(e) => setConcept(e.target.value)}
      placeholder="e.g., A dieselpunk city floating in the clouds, ruled by airship pirates and guilds fighting over a rare fuel source called 'Aetherium'."
      className="mt-6 h-36 w-full max-w-2xl resize-none rounded-xl border border-white/[0.08] bg-black/40 p-4 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none transition-all focus:border-violet-500/50 focus:ring-1 focus:ring-violet-500/20 custom-scrollbar"
      disabled={disabled}
    />
    {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    <button
      onClick={handleGenerate}
      disabled={disabled || !concept.trim()}
      className="mt-5 flex items-center gap-2 rounded-xl border border-violet-500/50 bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Icon name="send" className="h-4 w-4" />
      Generate World
    </button>
  </div>
);

// ─── Loading overlay ──────────────────────────────────────────────────────────
const LoadingOverlay: React.FC<{ status: "GENERATING" | "AI_REFINING" }> = ({ status }) => (
  <motion.div
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-sm"
  >
    <div className="rounded-2xl border border-violet-500/30 bg-violet-950/20 p-5">
      <Icon name="sparkles" className="h-8 w-8 text-violet-300 animate-spin" />
    </div>
    <p className="text-sm font-semibold text-zinc-200">{status === "GENERATING" ? "Building your world…" : "Refining your world…"}</p>
    <p className="max-w-xs text-center text-xs text-zinc-500">The AI is weaving together characters, locations, and lore.</p>
  </motion.div>
);

// ─── Main editor ──────────────────────────────────────────────────────────────
const AIWorldEditor: React.FC<AIWorldEditorProps> = ({
  world: initialWorld,
  onSave,
  onClose,
  disableEntranceAnimation = false,
}) => {
  const { settings } = useSettingsStore();
  const [world, setWorld] = useState<Partial<World>>({ name: "New AI World", description: "", entries: [], tags: [] });
  const [editorState, setEditorState] = useState<EditorState>("CONCEPT");
  const [concept, setConcept] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [refinementInput, setRefinementInput] = useState("");
  const [refinementHistory, setRefinementHistory] = useState<string[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialWorld) {
      setWorld(initialWorld);
      setEditorState("REFINING");
      if (initialWorld.entries && initialWorld.entries.length > 0) setActiveEntryId(initialWorld.entries[0].id);
    } else {
      setWorld({ name: "New AI World", description: "", entries: [], tags: [] });
      setEditorState("CONCEPT");
      setActiveEntryId(null);
      setConcept("");
      setError(null);
      setRefinementHistory([]);
    }
  }, [initialWorld]);

  const handleGenerate = async () => {
    if (!concept.trim()) return;
    setEditorState("GENERATING");
    setError(null);
    try {
      const { provider, apiKeys, models } = settings;
      const model = models?.[provider] || "";
      const apiKey = provider === LLMProvider.GEMINI ? process.env.API_KEY || "" : apiKeys[provider];
      if (!model || (provider !== LLMProvider.GEMINI && !apiKey)) throw new Error(`API key or model not configured for ${provider}.`);
      const generatedWorld = await generateWorldFromConcept({ provider, apiKey, model, concept });
      const entries = (generatedWorld.entries || []).map((e) => ({ ...e, id: crypto.randomUUID() }));
      setWorld({ ...generatedWorld, id: crypto.randomUUID(), entries });
      setActiveEntryId(entries[0]?.id || null);
      setEditorState("REFINING");
    } catch (err) {
      logger.error("World generation failed", err);
      setError(`Failed to generate: ${err instanceof Error ? err.message : "Unknown error"}`);
      setEditorState("CONCEPT");
    }
  };

  const handleRefine = useCallback(async (instructionOverride?: string) => {
    const instruction = (instructionOverride || refinementInput).trim();
    if (!instruction || !world) return;
    setEditorState("AI_REFINING");
    setError(null);
    try {
      const { provider, apiKeys, models } = settings;
      const model = models?.[provider] || "";
      const apiKey = provider === LLMProvider.GEMINI ? process.env.API_KEY || "" : apiKeys[provider];
      if (!model || (provider !== LLMProvider.GEMINI && !apiKey)) throw new Error(`API key or model not configured for ${provider}.`);
      const currentWorld = world as World;
      const refinedWorld = await refineWorldWithInstruction({ provider, apiKey, model, world: currentWorld, instruction });
      const existingIds = new Set((currentWorld.entries || []).map((e) => e.id));
      const finalEntries = (refinedWorld.entries || []).map((e) => existingIds.has(e.id) ? e : { ...e, id: crypto.randomUUID() });
      setWorld({ ...refinedWorld, entries: finalEntries });
      setRefinementHistory((prev) => [instruction, ...prev]);
      setRefinementInput("");
    } catch (err) {
      logger.error("World refinement failed", err);
      setError(`Failed to refine: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally { setEditorState("REFINING"); }
  }, [refinementInput, world, settings]);

  const handleSave = () => { if (world.name && world.entries) onSave(world as World); };

  const handleAddNewEntry = () => {
    const newEntry: WorldEntry = { id: crypto.randomUUID(), name: "New Entry", keys: [], content: "", enabled: true };
    setWorld((w) => ({ ...w, entries: [...(w.entries || []), newEntry] }));
    setActiveEntryId(newEntry.id);
  };

  const handleDeleteEntry = (id: string) => {
    setWorld((w) => {
      const newEntries = (w.entries || []).filter((e) => e.id !== id);
      if (activeEntryId === id) setActiveEntryId(newEntries[0]?.id || null);
      return { ...w, entries: newEntries };
    });
  };

  const handleEntryChange = useCallback(<K extends keyof WorldEntry>(id: string, field: K, value: WorldEntry[K]) => {
    setWorld((w) => ({ ...w, entries: (w.entries || []).map((e) => e.id === id ? { ...e, [field]: value } : e) }));
  }, []);

  const activeEntry = world.entries?.find((e) => e.id === activeEntryId);

  const handleRefineWithPreset = useCallback((preset: "expand" | "keywords" | "rewrite_dramatic") => {
    if (!activeEntry) return;
    let instruction = "";
    switch (preset) {
      case "expand": instruction = `Expand on the entry named "${activeEntry.name}". Add more details about its background and connections to the world.`; break;
      case "keywords": instruction = `Suggest 5-7 relevant keywords for "${activeEntry.name}" based on its content. Add these to its keys array.`; break;
      case "rewrite_dramatic": instruction = `Rewrite "${activeEntry.name}" in a more dramatic and evocative tone.`; break;
    }
    handleRefine(instruction);
  }, [activeEntry, handleRefine]);

  const handleAddKeywords = useCallback(() => {
    const inputEl = keyInputRef.current;
    if (!inputEl || !inputEl.value.trim() || !activeEntry) return;
    const newKeywords = inputEl.value.split(",").map((k) => k.trim()).filter(Boolean);
    if (newKeywords.length > 0) {
      const currentKeys = new Set((activeEntry.keys || []).map((k) => k.toLowerCase()));
      const unique = newKeywords.filter((k) => !currentKeys.has(k.toLowerCase()));
      if (unique.length > 0) handleEntryChange(activeEntry.id, "keys", [...(activeEntry.keys || []), ...unique]);
    }
    inputEl.value = "";
  }, [activeEntry, handleEntryChange]);

  const handleRemoveKeyword = useCallback((keyToRemove: string) => {
    if (!activeEntry) return;
    handleEntryChange(activeEntry.id, "keys", (activeEntry.keys || []).filter((k) => k !== keyToRemove));
  }, [activeEntry, handleEntryChange]);

  const handleKeyInputKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); handleAddKeywords(); }
    if (e.key === "Backspace" && keyInputRef.current?.value === "" && activeEntry?.keys && activeEntry.keys.length > 0) {
      handleRemoveKeyword(activeEntry.keys[activeEntry.keys.length - 1]);
    }
  }, [handleAddKeywords, handleRemoveKeyword, activeEntry]);

  const duplicateKeywordMap = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!world.entries || !activeEntryId) return map;
    for (const entry of world.entries) {
      if (entry.id === activeEntryId) continue;
      for (const key of entry.keys || []) { const lk = key.toLowerCase(); if (!map.has(lk)) map.set(lk, []); map.get(lk)!.push(entry.name || "Unnamed"); }
    }
    return map;
  }, [world.entries, activeEntryId]);

  const isRefining = editorState === "CONCEPT";

  return (
    <motion.div
      initial={disableEntranceAnimation ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={
          disableEntranceAnimation
            ? {
                opacity: 0,
                y: 24,
                scale: 0.968,
                filter: "blur(14px)",
              }
            : { y: 16, opacity: 0, scale: 0.985 }
        }
        animate={{
          y: 0,
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
        }}
        exit={{ y: 12, opacity: 0, scale: 0.985 }}
        transition={{
          duration: disableEntranceAnimation ? 0.34 : 0.2,
          ease: disableEntranceAnimation ? [0.16, 1, 0.3, 1] : "easeOut",
        }}
        role="dialog" aria-modal="true" aria-labelledby="ai-world-editor-title"
        className={`relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] shadow-[0_40px_100px_rgb(0_0_0_/_0.85)] transition-[max-width] duration-500 ${isRefining ? "max-w-3xl" : "max-w-[1400px]"} w-full max-h-[92vh]`}
        style={{ transformPerspective: 1400, transformOrigin: "50% 18%" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-violet-500/30 bg-violet-950/20 p-2 text-violet-300">
              <Icon name="sparkles" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="ai-world-editor-title" className="text-sm font-semibold text-zinc-100">AI World Editor</h2>
              {editorState !== "CONCEPT" && (
                <p className="text-[11px] text-zinc-500">{world.entries?.length || 0} entries generated</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={editorState !== "REFINING"}
              className="rounded-lg border border-crimson-500/50 bg-crimson-600 px-4 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-crimson-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save World
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <AnimatePresence>
            {(editorState === "GENERATING" || editorState === "AI_REFINING") && (
              <LoadingOverlay status={editorState} />
            )}
          </AnimatePresence>

          {editorState === "CONCEPT" && (
            <ConceptScreen concept={concept} setConcept={setConcept} handleGenerate={handleGenerate} error={error} disabled={false} />
          )}

          {editorState !== "CONCEPT" && (
            <div className="grid min-h-0 w-full" style={{ gridTemplateColumns: "260px 1fr 300px" }}>

              {/* Left: entry list */}
              <div className="flex flex-col border-r border-white/[0.06] bg-black/20">
                <div className="shrink-0 space-y-2 border-b border-white/[0.06] p-3">
                  <input
                    type="text" value={world.name || ""}
                    onChange={(e) => setWorld((w) => ({ ...w, name: e.target.value }))}
                    className="w-full bg-transparent text-sm font-semibold text-zinc-100 outline-none placeholder:text-zinc-600"
                  />
                  <p className="text-[11px] text-zinc-600">{world.entries?.length || 0} entries</p>
                </div>
                <div className="custom-scrollbar flex-1 overflow-y-auto p-2 space-y-0.5">
                  {(world.entries || []).map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => setActiveEntryId(entry.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-all ${
                        activeEntryId === entry.id
                          ? "bg-violet-950/30 border border-violet-500/30 text-violet-200"
                          : "border border-transparent text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200"
                      }`}
                    >
                      <Icon name={categoryIcons[entry.category || WorldEntryCategory.LORE] || "book-open"} className="h-3.5 w-3.5 shrink-0" />
                      <span className="flex-1 truncate text-xs font-medium">{entry.name || "Unnamed Entry"}</span>
                    </button>
                  ))}
                </div>
                <div className="shrink-0 border-t border-white/[0.06] p-2">
                  <button
                    onClick={handleAddNewEntry}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-violet-500/30 bg-violet-950/20 py-2 text-xs font-semibold text-violet-300 transition-colors hover:bg-violet-950/40"
                  >
                    <Icon name="add" className="h-3.5 w-3.5" /> New Entry
                  </button>
                </div>
              </div>

              {/* Center: editor */}
              <div className="flex flex-col bg-black/10">
                {activeEntry ? (
                  <>
                    <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.06] px-4 py-3">
                      <select
                        value={activeEntry.category || ""}
                        onChange={(e) => handleEntryChange(activeEntry.id, "category", e.target.value as WorldEntryCategory)}
                        className="rounded-md border border-white/[0.08] bg-black/40 px-2 py-1 text-[11px] text-zinc-300 outline-none focus:border-white/20"
                      >
                        <option value="">No Category</option>
                        {categoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <input
                        value={activeEntry.name || ""}
                        onChange={(e) => handleEntryChange(activeEntry.id, "name", e.target.value)}
                        className="flex-1 bg-transparent text-sm font-semibold text-zinc-100 outline-none placeholder:text-zinc-600"
                        placeholder="Entry Name"
                      />
                      <button onClick={() => handleDeleteEntry(activeEntry.id)} className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400">
                        <Icon name="delete" className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      value={activeEntry.content || ""}
                      onChange={(e) => handleEntryChange(activeEntry.id, "content", e.target.value)}
                      className="flex-1 resize-none bg-transparent p-5 text-[14px] leading-7 text-zinc-200 placeholder:text-zinc-600 outline-none custom-scrollbar focus:ring-0"
                      placeholder="Entry content…"
                    />
                    {/* Keywords */}
                    <div className="shrink-0 border-t border-white/[0.06] p-4 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">Keywords</p>
                      <div
                        onClick={() => keyInputRef.current?.focus()}
                        className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 p-2 cursor-text focus-within:border-violet-500/40"
                      >
                        {(activeEntry.keys || []).map((key) => {
                          const conflicts = duplicateKeywordMap.get(key.toLowerCase());
                          return (
                            <Tooltip key={key} content={conflicts ? `Also in: ${conflicts.join(", ")}` : undefined} position="top">
                              <div className={`flex items-center gap-1 rounded-md pl-2 pr-1 py-0.5 border ${conflicts ? "border-amber-600/50 bg-amber-950/40" : "border-violet-700/40 bg-violet-950/40"}`}>
                                {conflicts && <Icon name="alert-triangle" className="h-3 w-3 text-amber-400" />}
                                <span className="text-[11px] text-violet-200">{key}</span>
                                <button type="button" onClick={() => handleRemoveKeyword(key)} className="rounded-full p-0.5 hover:bg-violet-700/50">
                                  <Icon name="close" className="h-2.5 w-2.5 text-violet-300" />
                                </button>
                              </div>
                            </Tooltip>
                          );
                        })}
                        <input
                          ref={keyInputRef} type="text" onKeyDown={handleKeyInputKeyDown}
                          className="min-w-[100px] flex-grow bg-transparent text-xs text-zinc-200 outline-none placeholder:text-zinc-600"
                          placeholder="Add keywords…"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full items-center justify-center text-center p-8">
                    <p className="text-xs text-zinc-600">Select an entry to edit</p>
                  </div>
                )}
              </div>

              {/* Right: AI assistant */}
              <div className="flex flex-col border-l border-white/[0.06] bg-black/20">
                <div className="shrink-0 border-b border-white/[0.06] px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <Icon name="brain" className="h-3.5 w-3.5 text-violet-400" />
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-400">AI Assistant</p>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="shrink-0 space-y-2 border-b border-white/[0.06] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">Quick Actions</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { preset: "expand" as const, label: "Expand", icon: "zap" },
                      { preset: "keywords" as const, label: "Keywords", icon: "send" },
                    ].map(({ preset, label, icon }) => (
                      <button
                        key={preset}
                        disabled={!activeEntry}
                        onClick={() => handleRefineWithPreset(preset)}
                        className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Icon name={icon} className="h-3 w-3" /> {label}
                      </button>
                    ))}
                    <button
                      disabled={!activeEntry}
                      onClick={() => handleRefineWithPreset("rewrite_dramatic")}
                      className="col-span-2 flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Icon name="edit" className="h-3 w-3" /> Rewrite Dramatic
                    </button>
                  </div>
                </div>

                {/* History */}
                <div className="custom-scrollbar flex-1 overflow-y-auto p-3 space-y-1.5">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">History</p>
                    {refinementHistory.length > 0 && (
                      <button onClick={() => setRefinementHistory([])} className="text-[10px] text-zinc-600 transition-colors hover:text-red-400">Clear</button>
                    )}
                  </div>
                  {refinementHistory.length === 0 ? (
                    <p className="py-4 text-center text-[11px] italic text-zinc-700">No refinements yet.</p>
                  ) : (
                    refinementHistory.map((item, index) => (
                      <div key={index} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <p className="text-[11px] text-zinc-500">
                          <span className="text-violet-500 font-bold mr-1">›</span>
                          {item}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Refine input */}
                <div className="shrink-0 border-t border-white/[0.06] p-3 space-y-2">
                  {error && <p className="text-[11px] text-red-400">{error}</p>}
                  <div className="relative">
                    <input
                      type="text" value={refinementInput}
                      onChange={(e) => setRefinementInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleRefine()}
                      placeholder="Refine with AI…"
                      disabled={editorState === "AI_REFINING"}
                      className="w-full rounded-lg border border-white/[0.08] bg-black/40 py-2.5 pl-3.5 pr-12 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-violet-500/40 disabled:opacity-50"
                    />
                    <button
                      onClick={() => handleRefine()}
                      disabled={editorState === "AI_REFINING" || !refinementInput.trim()}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-violet-500/40 bg-violet-600 p-1.5 text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Icon name="send" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AIWorldEditor;
