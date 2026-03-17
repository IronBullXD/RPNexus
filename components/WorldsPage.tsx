import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { World } from "../types";
import { Icon } from "./Icon";
import Avatar from "./Avatar";
import WorldEditorPage from "./WorldEditorPage";
import { useWorldStore } from "../store/stores/worldStore";
import { motion, AnimatePresence } from "framer-motion";
import { warmWorldCache } from "../services/llmService";
import { logger } from "../services/logger";
import { DEFAULT_WORLD_TEMPLATES } from "../constants";
import AIWorldEditor from "./AIWorldEditor";
import { Tooltip } from "./Tooltip";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getCategoryColor = (category?: string): string => {
  switch (category?.toLowerCase()) {
    case "fantasy":     return "text-crimson-300 bg-crimson-950/40 border-crimson-700/40";
    case "sci-fi":      return "text-sky-300 bg-sky-950/40 border-sky-700/40";
    case "modern":      return "text-amber-300 bg-amber-950/40 border-amber-700/40";
    case "historical":  return "text-orange-300 bg-orange-950/40 border-orange-700/40";
    case "horror":      return "text-violet-300 bg-violet-950/40 border-violet-700/40";
    default:            return "text-zinc-300 bg-white/[0.04] border-white/[0.08]";
  }
};

const formatTimeAgo = (timestamp?: number) => {
  if (!timestamp) return "Never";
  const elapsed = Date.now() - timestamp;
  const m = 60_000, h = 3_600_000, d = 86_400_000;
  if (elapsed < h) return `${Math.max(1, Math.round(elapsed / m))}m ago`;
  if (elapsed < d) return `${Math.max(1, Math.round(elapsed / h))}h ago`;
  if (elapsed < d * 7) return `${Math.max(1, Math.round(elapsed / d))}d ago`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
};

// ─── Checkbox ─────────────────────────────────────────────────────────────────
const CustomCheckbox: React.FC<{
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | React.MouseEvent) => void;
  indeterminate?: boolean;
  id: string;
  label?: string;
}> = ({ checked, onChange, indeterminate = false, id, label }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
        <input
          ref={ref} type="checkbox" id={id} checked={checked} onChange={onChange}
          className="h-4 w-4 cursor-pointer appearance-none rounded border border-white/[0.14] bg-black/40 transition-colors checked:border-crimson-500 checked:bg-crimson-500 focus:outline-none focus:ring-1 focus:ring-crimson-500/50"
        />
        {checked && !indeterminate && <Icon name="checkmark" className="pointer-events-none absolute h-2.5 w-2.5 text-white" />}
        {indeterminate && <div className="pointer-events-none absolute h-0.5 w-2 rounded-sm bg-white" />}
      </div>
      {label && <label htmlFor={id} className="cursor-pointer text-xs font-semibold text-zinc-500">{label}</label>}
    </div>
  );
};

// ─── World item ───────────────────────────────────────────────────────────────
interface WorldItemProps {
  world: World;
  onOpen: () => void;
  onEditWithAi: () => void;
  onDelete: () => void;
  onExport: () => void;
  isSelected: boolean;
  onToggleSelect: () => void;
}

const WorldItem: React.FC<WorldItemProps> = ({ world, onOpen, onEditWithAi, onDelete, onExport, isSelected, onToggleSelect }) => {
  const totalEntries = world.entries?.length || 0;
  const enabledEntries = (world.entries || []).filter((e) => e.enabled).length;

  return (
    <article
      className={`group relative flex items-center gap-3 overflow-hidden rounded-xl border px-3.5 py-3 transition-all duration-150 ${
        isSelected
          ? "border-crimson-500/40 bg-crimson-950/20"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:bg-white/[0.04]"
      }`}
    >
      {/* Checkbox */}
      <div className="shrink-0 self-center" onClick={(e) => e.stopPropagation()}>
        <CustomCheckbox id={`select-world-${world.id}`} checked={isSelected} onChange={onToggleSelect} />
      </div>

      {/* Main content */}
      <button onClick={onOpen} className="flex flex-1 items-center gap-3.5 overflow-hidden text-left">
        <Avatar
          src={world.avatar} alt={world.name} shape="square"
          className="h-11 w-11 shrink-0 rounded-lg border border-white/[0.08]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-zinc-100">{world.name}</p>
            {world.category && (
              <span className={`shrink-0 rounded-full border px-2 py-px text-[10px] font-semibold uppercase tracking-wide ${getCategoryColor(world.category)}`}>
                {world.category}
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[12px] text-zinc-500 line-clamp-1">
            {world.description || "No description."}
          </p>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-600">
            <span className="flex items-center gap-1">
              <Icon name="book-open" className="h-3 w-3" />
              {totalEntries} entries
            </span>
            <span className="flex items-center gap-1 text-emerald-600">
              <Icon name="check-square" className="h-3 w-3" />
              {enabledEntries} enabled
            </span>
            <span className="flex items-center gap-1">
              <Icon name="history" className="h-3 w-3" />
              {formatTimeAgo(world.lastModified)}
            </span>
          </div>
        </div>
      </button>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <Tooltip content="Edit" position="top">
          <button onClick={onOpen} className="rounded-lg p-1.5 text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-200" aria-label={`Edit ${world.name}`}>
            <Icon name="edit" className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip content="AI Edit" position="top">
          <button onClick={onEditWithAi} className="rounded-lg p-1.5 text-zinc-600 hover:bg-violet-500/10 hover:text-violet-300" aria-label={`AI edit ${world.name}`}>
            <Icon name="sparkles" className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip content="Export" position="top">
          <button onClick={onExport} className="rounded-lg p-1.5 text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-200" aria-label={`Export ${world.name}`}>
            <Icon name="export" className="h-4 w-4" />
          </button>
        </Tooltip>
        <Tooltip content="Delete" position="top">
          <button onClick={onDelete} className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400" aria-label={`Delete ${world.name}`}>
            <Icon name="delete" className="h-4 w-4" />
          </button>
        </Tooltip>
      </div>
    </article>
  );
};

// ─── Template selection modal ─────────────────────────────────────────────────
const TemplateSelectionModal: React.FC<{
  onSelect: (template: Partial<World> | null) => void;
  onSelectAi: () => void;
  onClose: () => void;
}> = ({ onSelect, onSelectAi, onClose }) => (
  <motion.div
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <motion.div
      initial={{ y: 16, opacity: 0, scale: 0.985 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 12, opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      role="dialog" aria-modal="true" aria-labelledby="template-selection-title"
      className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
        <div>
          <h2 id="template-selection-title" className="text-sm font-semibold text-zinc-100">Create a New World</h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">Choose how you want to start building lore.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 hover:border-white/20 hover:text-zinc-200">
          <Icon name="close" className="h-4 w-4" />
        </button>
      </header>

      <main className="custom-scrollbar flex-1 overflow-y-auto p-5 space-y-5">
        {/* Creation modes */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            onClick={() => onSelect(null)}
            className="group flex items-start gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-left transition-all hover:border-white/20 hover:bg-white/[0.05]"
          >
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-2.5 text-zinc-300">
              <Icon name="add" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-100">Blank Canvas</p>
              <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">Start empty and design every location, character, and rule from scratch.</p>
            </div>
          </button>

          <button
            onClick={onSelectAi}
            className="group flex items-start gap-4 rounded-xl border border-violet-500/30 bg-violet-950/20 p-4 text-left transition-all hover:border-violet-400/50 hover:bg-violet-950/30"
          >
            <div className="rounded-lg border border-violet-500/30 bg-violet-900/30 p-2.5 text-violet-300">
              <Icon name="sparkles" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-violet-100">AI Assistant</p>
              <p className="mt-1 text-[12px] leading-relaxed text-violet-300/70">Describe a concept and let AI generate a complete first draft to refine.</p>
            </div>
          </button>
        </div>

        {/* Templates */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">Starter Templates</p>
            <span className="text-[11px] text-zinc-700">{DEFAULT_WORLD_TEMPLATES.length} available</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {DEFAULT_WORLD_TEMPLATES.map((template) => (
              <button
                key={template.id}
                onClick={() => onSelect(template)}
                className="group flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 text-left transition-all hover:border-white/[0.14] hover:bg-white/[0.04]"
              >
                <Avatar src={template.avatar} alt={template.name} shape="square" className="h-10 w-10 shrink-0 rounded-lg border border-white/[0.08]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-200">{template.name}</p>
                  <span className={`mt-1 inline-block rounded-full border px-2 py-px text-[10px] font-semibold ${getCategoryColor(template.category)}`}>
                    {template.category}
                  </span>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 line-clamp-2">{template.description}</p>
                  <p className="mt-1.5 flex items-center gap-1 text-[10px] text-zinc-700">
                    <Icon name="book-open" className="h-3 w-3" />
                    {template.entries.length} starter entries
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </motion.div>
  </motion.div>
);

// ─── Empty state ──────────────────────────────────────────────────────────────
const EmptyState: React.FC<{ hasFilters: boolean; onCreate: () => void }> = ({ hasFilters, onCreate }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
      <Icon name="book-open" className="h-8 w-8 text-zinc-600" />
    </div>
    <p className="mt-4 text-sm font-semibold text-zinc-400">
      {hasFilters ? "No worlds match your filters" : "No worlds yet"}
    </p>
    <p className="mt-1 max-w-xs text-xs text-zinc-600">
      {hasFilters
        ? "Try a broader search or clear the category filter."
        : "Create your first worldbook to anchor locations, factions, and lore."}
    </p>
    {!hasFilters && (
      <button
        onClick={onCreate}
        className="mt-4 rounded-lg border border-crimson-500/50 bg-crimson-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-crimson-500"
      >
        Create World
      </button>
    )}
  </div>
);

// ─── Main page ────────────────────────────────────────────────────────────────
interface WorldsPageProps {
  worlds: World[];
  onClose: () => void;
}

type ActiveOverlay = "template" | "editor" | "ai" | null;

const WorldsPage: React.FC<WorldsPageProps> = ({ onClose }) => {
  const { worlds, saveWorld, deleteWorld, importWorlds } = useWorldStore();
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlay>(null);
  const [editingWorld, setEditingWorld] = useState<Partial<World> | null>(null);
  const [disableOverlayEntrance, setDisableOverlayEntrance] = useState(false);
  const [selectedWorldIds, setSelectedWorldIds] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("lastModified-desc");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !activeOverlay) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, activeOverlay]);

  useEffect(() => {
    if (worlds.length > 0) {
      const timer = setTimeout(() => {
        logger.log("Preloading all world indices from Worlds page.");
        warmWorldCache(worlds);
      }, 200);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [worlds]);

  const handleCreateFromTemplate = useCallback((template: Partial<World> | null) => {
    const newWorld: Partial<World> = template
      ? { ...template, id: crypto.randomUUID() }
      : { name: "New World", entries: [] };
    setEditingWorld(newWorld);
    setDisableOverlayEntrance(true);
    setActiveOverlay("editor");
  }, []);

  const handleCreateWithAi = useCallback(() => {
    setEditingWorld(null);
    setDisableOverlayEntrance(true);
    setActiveOverlay("ai");
  }, []);

  const handleEdit = (world: World) => {
    setEditingWorld(world);
    setDisableOverlayEntrance(false);
    setActiveOverlay("editor");
  };
  const handleEditWithAi = (world: World) => {
    setEditingWorld(world);
    setDisableOverlayEntrance(false);
    setActiveOverlay("ai");
  };
  const handleSave = (world: World) => {
    saveWorld(world);
    setDisableOverlayEntrance(false);
    setActiveOverlay(null);
    setEditingWorld(null);
  };

  const handleToggleWorldSelection = (worldId: string) => {
    setSelectedWorldIds((prev) => {
      const next = new Set(prev);
      if (next.has(worldId)) {
        next.delete(worldId);
      } else {
        next.add(worldId);
      }
      return next;
    });
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        if (Array.isArray(imported) && imported.every((item) => item && "id" in item && "name" in item && "entries" in item)) {
          importWorlds(imported);
        } else { alert("Invalid world file format."); }
      } catch { alert("Failed to parse world file. Ensure it is valid JSON."); }
    };
    reader.readAsText(file);
    if (event.target) event.target.value = "";
  };

  const handleExportWorld = (world: World) => {
    try {
      const filename = `${world.name.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.json`;
      const blob = new Blob([JSON.stringify([world], null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (err) { alert(`Error: ${err instanceof Error ? err.message : "Unknown error"}`); }
  };

  const handleExportSelectedWorlds = () => {
    if (selectedWorldIds.size === 0) { alert("No worlds selected."); return; }
    const worldsToExport = worlds.filter((w) => selectedWorldIds.has(w.id));
    try {
      const filename = worldsToExport.length === 1
        ? `${worldsToExport[0].name.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.json`
        : "worlds_selected.json";
      const blob = new Blob([JSON.stringify(worldsToExport, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (err) { alert(`Error: ${err instanceof Error ? err.message : "Unknown error"}`); }
  };

  const handleExportSelectedAsText = () => {
    if (selectedWorldIds.size === 0) { alert("No worlds selected."); return; }
    const worldsToExport = worlds.filter((w) => selectedWorldIds.has(w.id));
    const textContent = worldsToExport.map((world) => {
      const entriesText = (world.entries || [])
        .filter((e) => e.enabled && e.content)
        .map((e) => `--- ${e.name || "Unnamed Entry"} ---\n${e.content}`)
        .join("\n\n");
      return `[${world.name}]\n\n${entriesText || "(No exportable entries.)"}`;
    }).join("\n\n\n");
    try {
      const filename = worldsToExport.length === 1 ? `${worldsToExport[0].name.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_export.txt` : "worlds_export.txt";
      const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click();
      document.body.removeChild(a); URL.revokeObjectURL(url);
    } catch (err) { alert(`Error: ${err instanceof Error ? err.message : "Unknown error"}`); }
  };

  const worldCategories = useMemo(() => [
    "All",
    ...new Set([...worlds.map((w) => w.category), ...DEFAULT_WORLD_TEMPLATES.map((t) => t.category)].filter(Boolean) as string[]),
  ], [worlds]);

  const filteredAndSortedWorlds = useMemo(() => {
    return worlds
      .filter((world) => {
        const categoryMatch = categoryFilter === "All" || world.category === categoryFilter;
        const query = searchQuery.trim().toLowerCase();
        const searchMatch = query === "" || world.name.toLowerCase().includes(query) || (world.description || "").toLowerCase().includes(query) || (world.tags || []).some((t) => t.toLowerCase().includes(query));
        return categoryMatch && searchMatch;
      })
      .sort((a, b) => {
        switch (sortOrder) {
          case "name-asc": return a.name.localeCompare(b.name);
          case "name-desc": return b.name.localeCompare(a.name);
          case "createdAt-desc": return (b.createdAt || 0) - (a.createdAt || 0);
          case "createdAt-asc": return (a.createdAt || 0) - (b.createdAt || 0);
          case "entries-desc": return (b.entries?.length || 0) - (a.entries?.length || 0);
          case "entries-asc": return (a.entries?.length || 0) - (b.entries?.length || 0);
          default: return (b.lastModified || 0) - (a.lastModified || 0);
        }
      });
  }, [worlds, categoryFilter, sortOrder, searchQuery]);

  const visibleWorldIds = useMemo(() => new Set(filteredAndSortedWorlds.map((w) => w.id)), [filteredAndSortedWorlds]);
  const selectedVisibleCount = useMemo(() => [...selectedWorldIds].filter((id) => visibleWorldIds.has(id)).length, [selectedWorldIds, visibleWorldIds]);
  const allSelected = filteredAndSortedWorlds.length > 0 && selectedVisibleCount === filteredAndSortedWorlds.length;
  const isIndeterminate = selectedVisibleCount > 0 && !allSelected;

  const totalEntries = useMemo(() => worlds.reduce((sum, w) => sum + (w.entries?.length || 0), 0), [worlds]);
  const enabledEntries = useMemo(() => worlds.reduce((sum, w) => sum + (w.entries || []).filter((e) => e.enabled).length, 0), [worlds]);

  const handleToggleSelectAll = () => {
    setSelectedWorldIds((prev) => {
      const next = new Set(prev);
      if (allSelected) { filteredAndSortedWorlds.forEach((w) => next.delete(w.id)); }
      else { filteredAndSortedWorlds.forEach((w) => next.add(w.id)); }
      return next;
    });
  };

  const hasFilters = searchQuery !== "" || categoryFilter !== "All";

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: 20, opacity: 0, scale: 0.985 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 16, opacity: 0, scale: 0.985 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          role="dialog" aria-modal="true" aria-labelledby="worlds-page-title"
          className="flex h-[90vh] w-[min(96vw,1200px)] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          {/* Header */}
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
            <div>
              <h2 id="worlds-page-title" className="text-sm font-semibold text-zinc-100">Worlds Archive</h2>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                {worlds.length} worlds · {totalEntries} entries · {enabledEntries} enabled
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setDisableOverlayEntrance(false);
                  setActiveOverlay("template");
                }}
                className="rounded-lg border border-crimson-500/50 bg-crimson-600 px-3.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-crimson-500"
              >
                + New World
              </button>
              <button
                onClick={onClose} aria-label="Close worlds"
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Body */}
          <div className="flex min-h-0 flex-1 xl:grid xl:grid-cols-[220px_1fr]">

            {/* Sidebar */}
            <aside className="hidden xl:flex flex-col gap-4 overflow-y-auto border-r border-white/[0.06] bg-black/20 px-3 py-4 custom-scrollbar">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Worlds", value: worlds.length, color: "text-zinc-100" },
                  { label: "Entries", value: totalEntries, color: "text-zinc-100" },
                  { label: "Enabled", value: enabledEntries, color: "text-emerald-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">{label}</p>
                    <p className={`mt-0.5 text-lg font-bold ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Categories */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">Categories</p>
                <div className="flex flex-wrap gap-1.5">
                  {worldCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        categoryFilter === cat
                          ? "border-crimson-500/50 bg-crimson-950/30 text-crimson-300"
                          : "border-white/[0.07] bg-white/[0.02] text-zinc-500 hover:border-white/20 hover:text-zinc-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulk actions */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600">Bulk Actions</p>
                <input type="file" ref={fileInputRef} onChange={handleFileImport} className="hidden" accept=".json" />
                <div className="space-y-1.5">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                  >
                    <Icon name="import" className="h-3.5 w-3.5" /> Import
                  </button>
                  <button
                    onClick={handleExportSelectedWorlds}
                    disabled={selectedWorldIds.size === 0}
                    className="flex w-full items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="export" className="h-3.5 w-3.5" /> Export JSON
                  </button>
                  <button
                    onClick={handleExportSelectedAsText}
                    disabled={selectedWorldIds.size === 0}
                    className="flex w-full items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="terminal" className="h-3.5 w-3.5" /> Export Text
                  </button>
                  {selectedWorldIds.size > 0 && (
                    <button
                      onClick={() => setSelectedWorldIds(new Set())}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-zinc-300"
                    >
                      Clear Selection
                    </button>
                  )}
                </div>
              </div>
            </aside>

            {/* Main content */}
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Toolbar */}
              <div className="flex shrink-0 flex-col gap-2.5 border-b border-white/[0.06] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                    <input
                      type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search worlds, descriptions, tags…"
                      className="w-full rounded-lg border border-white/[0.08] bg-black/40 py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-white/20"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-300">
                        <Icon name="close" className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <select
                    value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}
                    className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-xs text-zinc-300 outline-none focus:border-white/20"
                  >
                    <option value="lastModified-desc">Recently updated</option>
                    <option value="name-asc">Name A–Z</option>
                    <option value="name-desc">Name Z–A</option>
                    <option value="entries-desc">Most entries</option>
                    <option value="entries-asc">Fewest entries</option>
                    <option value="createdAt-desc">Newest</option>
                    <option value="createdAt-asc">Oldest</option>
                  </select>
                </div>

                {worlds.length > 0 && (
                  <div className="flex items-center justify-between">
                    <CustomCheckbox id="select-all-worlds" checked={allSelected} indeterminate={isIndeterminate} onChange={handleToggleSelectAll} label="Select all" />
                    <span className="text-[11px] text-zinc-600">
                      {filteredAndSortedWorlds.length} result{filteredAndSortedWorlds.length !== 1 ? "s" : ""}
                      {selectedWorldIds.size > 0 && <span className="ml-2 text-zinc-500">· {selectedWorldIds.size} selected</span>}
                    </span>
                  </div>
                )}
              </div>

              {/* List */}
              <main className="custom-scrollbar flex-1 overflow-y-auto p-3">
                {filteredAndSortedWorlds.length > 0 ? (
                  <div className="space-y-1.5">
                    {filteredAndSortedWorlds.map((world) => (
                      <WorldItem
                        key={world.id}
                        world={world}
                        onOpen={() => handleEdit(world)}
                        onEditWithAi={() => handleEditWithAi(world)}
                        onDelete={() => deleteWorld(world.id)}
                        onExport={() => handleExportWorld(world)}
                        isSelected={selectedWorldIds.has(world.id)}
                        onToggleSelect={() => handleToggleWorldSelection(world.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    hasFilters={hasFilters}
                    onCreate={() => {
                      setDisableOverlayEntrance(false);
                      setActiveOverlay("template");
                    }}
                  />
                )}
              </main>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <AnimatePresence initial={false}>
        {activeOverlay === "editor" && (
          <WorldEditorPage
            world={editingWorld}
            onSave={handleSave}
            disableEntranceAnimation={disableOverlayEntrance}
            onClose={() => {
              setDisableOverlayEntrance(false);
              setActiveOverlay(null);
              setEditingWorld(null);
            }}
          />
        )}
        {activeOverlay === "ai" && (
          <AIWorldEditor
            world={editingWorld}
            onSave={handleSave}
            disableEntranceAnimation={disableOverlayEntrance}
            onClose={() => {
              setDisableOverlayEntrance(false);
              setActiveOverlay(null);
              setEditingWorld(null);
            }}
          />
        )}
        {activeOverlay === "template" && (
          <TemplateSelectionModal
            onSelect={handleCreateFromTemplate}
            onSelectAi={handleCreateWithAi}
            onClose={() => {
              setDisableOverlayEntrance(false);
              setActiveOverlay(null);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default WorldsPage;
