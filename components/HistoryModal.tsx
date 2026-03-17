import React, { useState, useMemo, useEffect, useRef } from "react";
import { Character, Message } from "../types";
import { Icon } from "./Icon";
import Avatar from "./Avatar";
import { useCharacterStore } from "../store/stores/characterStore";
import { useChatStore, GroupSession, Session } from "../store/stores/chatStore";
import { motion, AnimatePresence } from "framer-motion";
import { useUIStore } from "../store/stores/uiStore";

interface HistoryModalProps {
  onClose: () => void;
}

type SortOption = "recent" | "oldest" | "title";

interface SingleHistoryEntry {
  id: string;
  charId: string;
  character: Character;
  session: Session;
  lastMessage: Message | null;
  lastMessageTimestamp: number;
  messageCount: number;
  searchBlob: string;
}

interface GroupHistoryEntry {
  id: string;
  session: GroupSession;
  sessionCharacters: Character[];
  lastMessage: Message | null;
  lastMessageTimestamp: number;
  messageCount: number;
  participantsLabel: string;
  searchBlob: string;
}

const formatRelativeTimestamp = (timestamp?: number): string => {
  if (!timestamp) return "No activity";
  const deltaMs = Date.now() - timestamp;
  if (deltaMs < 60_000) return "Just now";
  if (deltaMs < 3_600_000) return `${Math.floor(deltaMs / 60_000)}m ago`;
  if (deltaMs < 86_400_000) return `${Math.floor(deltaMs / 3_600_000)}h ago`;
  if (deltaMs < 604_800_000) return `${Math.floor(deltaMs / 86_400_000)}d ago`;
  return new Date(timestamp).toLocaleDateString();
};

const formatAbsoluteTimestamp = (timestamp?: number): string => {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const sortEntries = <T extends { title: string; lastMessageTimestamp: number }>(
  entries: T[],
  sortBy: SortOption,
) => {
  return [...entries].sort((a, b) => {
    if (sortBy === "oldest") return a.lastMessageTimestamp - b.lastMessageTimestamp;
    if (sortBy === "title") return a.title.localeCompare(b.title);
    return b.lastMessageTimestamp - a.lastMessageTimestamp;
  });
};

const CustomCheckbox: React.FC<{
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement> | React.MouseEvent) => void;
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
          className="h-4 w-4 cursor-pointer appearance-none rounded border border-white/[0.14] bg-black/40 transition-colors checked:border-crimson-500 checked:bg-crimson-500 focus:outline-none focus:ring-1 focus:ring-crimson-500/50"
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
          className="cursor-pointer text-xs font-semibold text-zinc-400"
        >
          {label}
        </label>
      )}
    </div>
  );
};

interface HistoryItemProps {
  avatars: (string | undefined)[];
  title: string;
  contextLabel: string;
  lastMessage: string;
  lastMessageTimestamp?: number;
  messageCount: number;
  onOpen: () => void;
  onDelete: () => void;
  onExport: () => void;
  isSelected: boolean;
  onToggleSelect: () => void;
}

const HistoryItem: React.FC<HistoryItemProps> = ({
  avatars,
  title,
  contextLabel,
  lastMessage,
  lastMessageTimestamp,
  messageCount,
  onOpen,
  onDelete,
  onExport,
  isSelected,
  onToggleSelect,
}) => {
  return (
    <div
      className={`group relative flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all duration-150 ${
        isSelected
          ? "border-crimson-500/40 bg-crimson-950/20"
          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:bg-white/[0.04]"
      }`}
    >
      <div className="shrink-0 self-center">
        <CustomCheckbox
          id={`select-${title}-${contextLabel}`}
          checked={isSelected}
          onChange={onToggleSelect}
        />
      </div>

      <button
        onClick={onOpen}
        className="flex flex-1 items-center gap-3.5 overflow-hidden text-left"
      >
        <div className="flex shrink-0 -space-x-2.5">
          {avatars.slice(0, 3).map((avatar, i) => (
            <Avatar
              key={i}
              src={avatar}
              alt=""
              shape="circle"
              className="h-10 w-10 border-2 border-[#111111] shadow-md"
            />
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-sm font-semibold text-zinc-100">{title}</p>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium text-zinc-400">
                {formatRelativeTimestamp(lastMessageTimestamp)}
              </p>
              <p className="text-[10px] text-zinc-600">
                {formatAbsoluteTimestamp(lastMessageTimestamp)}
              </p>
            </div>
          </div>

          <div className="mt-1 flex items-center gap-2">
            <span className="truncate text-[11px] text-zinc-500">{contextLabel}</span>
            <span className="text-zinc-700">&middot;</span>
            <span className="shrink-0 text-[11px] text-zinc-600">
              {messageCount} {messageCount === 1 ? "msg" : "msgs"}
            </span>
          </div>

          {lastMessage && (
            <p
              className="mt-1 text-[12px] leading-snug text-zinc-500"
              style={{
                display: "-webkit-box",
                overflow: "hidden",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 1,
              }}
            >
              {lastMessage}
            </p>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <button
          onClick={onOpen}
          className="rounded-lg p-1.5 text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-200"
          aria-label={`Open chat: ${title}`}
        >
          <Icon name="arrow-right" className="h-4 w-4" />
        </button>
        <button
          onClick={onExport}
          className="rounded-lg p-1.5 text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-200"
          aria-label={`Export chat: ${title}`}
        >
          <Icon name="export" className="h-4 w-4" />
        </button>
        <button
          onClick={onDelete}
          className="rounded-lg p-1.5 text-zinc-600 hover:bg-red-500/10 hover:text-red-400"
          aria-label={`Delete chat: ${title}`}
        >
          <Icon name="delete" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

const EmptyState: React.FC<{ icon: string; heading: string; body: string }> = ({
  icon,
  heading,
  body,
}) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
      <Icon name={icon} className="h-8 w-8 text-zinc-600" />
    </div>
    <p className="mt-4 text-sm font-semibold text-zinc-400">{heading}</p>
    <p className="mt-1 max-w-xs text-xs text-zinc-600">{body}</p>
  </div>
);

function HistoryModal({ onClose }: HistoryModalProps) {
  const { characters } = useCharacterStore();
  const {
    sessions,
    characterSessions,
    groupSessions,
    messages: allMessages,
    deleteSession,
    deleteGroupSession,
    exportChats,
    importChats,
  } = useChatStore();
  const {
    requestConfirmation,
    setCurrentView,
    setActiveCharacterId,
    setActiveSessionId,
    setActiveGroupSessionId,
  } = useUIStore();

  const [activeTab, setActiveTab] = useState<"single" | "group">("single");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [activeTab]);

  const charactersById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  );

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          if (e.target?.result) importChats(e.target.result as string);
        } catch {
          alert("Failed to parse chat file.");
        }
      };
      reader.readAsText(file);
      if (event.target) event.target.value = "";
    }
  };

  const handleExportAll = () => {
    const allSessionIds = Object.keys(sessions);
    const allGroupSessionIds = Object.keys(groupSessions);
    if (allSessionIds.length === 0 && allGroupSessionIds.length === 0) {
      alert("No chats to export.");
      return;
    }
    exportChats(allSessionIds, allGroupSessionIds);
  };

  const singleChatSessions = useMemo<SingleHistoryEntry[]>(() => {
    return Object.entries(characterSessions || {}).flatMap(
      ([charId, sessionIds]: [string, string[]]) => {
        const character = charactersById.get(charId);
        if (!character) return [];
        return sessionIds
          .map((sessionId) => {
            const session = sessions[sessionId];
            if (!session) return null;
            const lastMessage =
              session.messageIds.length > 0
                ? allMessages[session.messageIds[session.messageIds.length - 1]]
                : null;
            return {
              id: session.id,
              charId,
              character,
              session,
              lastMessage,
              lastMessageTimestamp: lastMessage?.timestamp || 0,
              messageCount: session.messageIds.length,
              searchBlob: [character.name, session.title, lastMessage?.content || ""]
                .join(" ")
                .toLowerCase(),
            };
          })
          .filter((item): item is SingleHistoryEntry => item !== null);
      },
    );
  }, [characterSessions, charactersById, sessions, allMessages]);

  const groupChatSessions = useMemo<GroupHistoryEntry[]>(() => {
    return Object.values(groupSessions || {}).map((session: GroupSession) => {
      const sessionCharacters = session.characterIds
        .map((id) => charactersById.get(id))
        .filter((c): c is Character => !!c);
      const lastMessage =
        session.messageIds.length > 0
          ? allMessages[session.messageIds[session.messageIds.length - 1]]
          : null;
      const participantCount = sessionCharacters.length;
      return {
        id: session.id,
        session,
        sessionCharacters,
        lastMessage,
        lastMessageTimestamp: lastMessage?.timestamp || 0,
        messageCount: session.messageIds.length,
        participantsLabel: `${participantCount} participant${participantCount === 1 ? "" : "s"}`,
        searchBlob: [
          session.title,
          session.scenario,
          sessionCharacters.map((c) => c.name).join(" "),
          lastMessage?.content || "",
        ]
          .join(" ")
          .toLowerCase(),
      };
    });
  }, [groupSessions, allMessages, charactersById]);

  const filteredSingleChatSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? singleChatSessions.filter((s) => s.searchBlob.includes(query))
      : singleChatSessions;
    return sortEntries(
      filtered.map((s) => ({ ...s, title: `${s.character.name} ${s.session.title}` })),
      sortBy,
    );
  }, [singleChatSessions, searchQuery, sortBy]);

  const filteredGroupChatSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? groupChatSessions.filter((s) => s.searchBlob.includes(query))
      : groupChatSessions;
    return sortEntries(
      filtered.map((s) => ({ ...s, title: s.session.title })),
      sortBy,
    );
  }, [groupChatSessions, searchQuery, sortBy]);

  const displayedIds = useMemo(() => {
    return activeTab === "single"
      ? filteredSingleChatSessions.map((s) => s.id)
      : filteredGroupChatSessions.map((s) => s.id);
  }, [activeTab, filteredSingleChatSessions, filteredGroupChatSessions]);

  const handleToggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedVisibleCount = useMemo(
    () => displayedIds.filter((id) => selectedIds.has(id)).length,
    [displayedIds, selectedIds],
  );

  const allSelected = displayedIds.length > 0 && selectedVisibleCount === displayedIds.length;
  const isIndeterminate = selectedVisibleCount > 0 && !allSelected;

  const handleToggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        displayedIds.forEach((id) => next.delete(id));
      } else {
        displayedIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleDeleteSelected = () => {
    requestConfirmation(
      () => {
        selectedIds.forEach((id) => {
          if (activeTab === "single") {
            const sessionData = singleChatSessions.find((s) => s.id === id);
            if (sessionData) deleteSession(sessionData.charId, id);
          } else {
            deleteGroupSession(id);
          }
        });
        setSelectedIds(new Set());
      },
      "Delete Selected Chats",
      `Permanently delete ${selectedIds.size} selected chat(s)? This cannot be undone.`,
      "Delete",
      "danger",
    );
  };

  const handleDeleteSingle = (entry: SingleHistoryEntry) => {
    requestConfirmation(
      () => {
        deleteSession(entry.charId, entry.id);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(entry.id);
          return next;
        });
      },
      "Delete Chat",
      `Delete "${entry.session.title}" with ${entry.character.name}? This cannot be undone.`,
      "Delete",
      "danger",
    );
  };

  const handleDeleteGroup = (entry: GroupHistoryEntry) => {
    requestConfirmation(
      () => {
        deleteGroupSession(entry.id);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(entry.id);
          return next;
        });
      },
      "Delete Group Chat",
      `Delete "${entry.session.title}"? This cannot be undone.`,
      "Delete",
      "danger",
    );
  };

  const handleExportSelected = () => {
    if (selectedIds.size === 0) return;
    if (activeTab === "single") {
      exportChats(Array.from(selectedIds), []);
    } else {
      exportChats([], Array.from(selectedIds));
    }
  };

  const handleSelectSession = (characterId: string, sessionId: string) => {
    setActiveCharacterId(characterId);
    setActiveSessionId(sessionId);
    setCurrentView("CHAT");
    onClose();
  };

  const handleSelectGroupSession = (sessionId: string) => {
    setActiveGroupSessionId(sessionId);
    setCurrentView("GROUP_CHAT");
    onClose();
  };

  const activeCount =
    activeTab === "single"
      ? filteredSingleChatSessions.length
      : filteredGroupChatSessions.length;

  const hiddenSelectedCount = selectedIds.size - selectedVisibleCount;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 16, opacity: 0, scale: 0.985 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        className="relative flex h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] text-zinc-100 shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2
              id="history-modal-title"
              className="text-sm font-semibold text-zinc-100"
            >
              Chat History
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {singleChatSessions.length} single &middot; {groupChatSessions.length} group
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileImport}
              className="hidden"
              accept=".json"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              <Icon name="import" className="h-3.5 w-3.5" />
              Import
            </button>
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              <Icon name="export" className="h-3.5 w-3.5" />
              Export All
            </button>
            <button
              onClick={onClose}
              aria-label="Close history"
              className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex shrink-0 flex-col gap-2.5 border-b border-white/[0.06] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/[0.07] bg-black/30 p-0.5">
              <button
                onClick={() => setActiveTab("single")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  activeTab === "single"
                    ? "bg-white/[0.08] text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Single
                <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-px text-[10px] text-zinc-400">
                  {singleChatSessions.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("group")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  activeTab === "group"
                    ? "bg-white/[0.08] text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Group
                <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-px text-[10px] text-zinc-400">
                  {groupChatSessions.length}
                </span>
              </button>
            </div>

            <div className="relative min-w-0 flex-1">
              <Icon
                name="search"
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === "single"
                    ? "Search by character, title, message..."
                    : "Search by group, scenario, participant..."
                }
                className="w-full rounded-lg border border-white/[0.08] bg-black/40 py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-white/20 focus:ring-1 focus:ring-white/10"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-300"
                >
                  <Icon name="close" className="h-3 w-3" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-1.5 text-xs text-zinc-300 outline-none focus:border-white/20"
            >
              <option value="recent">Most recent</option>
              <option value="oldest">Oldest</option>
              <option value="title">Title A-Z</option>
            </select>
          </div>

          {displayedIds.length > 0 && (
            <div className="flex items-center justify-between">
              <CustomCheckbox
                id="select-all-history"
                checked={allSelected}
                indeterminate={isIndeterminate}
                onChange={handleToggleSelectAll}
                label="Select all"
              />
              <span className="text-[11px] text-zinc-600">
                {activeCount} result{activeCount === 1 ? "" : "s"}
                {selectedVisibleCount > 0 && (
                  <span className="ml-2 text-zinc-500">
                    &middot; {selectedVisibleCount} selected
                  </span>
                )}
              </span>
            </div>
          )}
        </div>

        <main className="custom-scrollbar flex-1 overflow-y-auto p-3">
          {activeTab === "single" ? (
            filteredSingleChatSessions.length > 0 ? (
              <div className="space-y-1.5">
                {filteredSingleChatSessions.map((entry) => (
                  <HistoryItem
                    key={entry.id}
                    avatars={[entry.character.avatar]}
                    title={entry.character.name}
                    contextLabel={entry.session.title}
                    lastMessage={entry.lastMessage?.content || ""}
                    lastMessageTimestamp={entry.lastMessage?.timestamp}
                    messageCount={entry.messageCount}
                    onOpen={() => handleSelectSession(entry.charId, entry.id)}
                    onDelete={() => handleDeleteSingle(entry)}
                    onExport={() => exportChats([entry.id], [])}
                    isSelected={selectedIds.has(entry.id)}
                    onToggleSelect={() => handleToggleSelection(entry.id)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="history"
                heading={searchQuery ? "No chats match your search" : "No single chat history"}
                body={
                  searchQuery
                    ? "Try a different term or clear the search."
                    : "Start a chat with a character and it will appear here."
                }
              />
            )
          ) : filteredGroupChatSessions.length > 0 ? (
            <div className="space-y-1.5">
              {filteredGroupChatSessions.map((entry) => (
                <HistoryItem
                  key={entry.id}
                  avatars={entry.sessionCharacters.map((c) => c.avatar)}
                  title={entry.session.title}
                  contextLabel={entry.participantsLabel}
                  lastMessage={entry.lastMessage?.content || ""}
                  lastMessageTimestamp={entry.lastMessage?.timestamp}
                  messageCount={entry.messageCount}
                  onOpen={() => handleSelectGroupSession(entry.id)}
                  onDelete={() => handleDeleteGroup(entry)}
                  onExport={() => exportChats([], [entry.id])}
                  isSelected={selectedIds.has(entry.id)}
                  onToggleSelect={() => handleToggleSelection(entry.id)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="users-2"
              heading={searchQuery ? "No group chats match your search" : "No group chat history"}
              body={
                searchQuery
                  ? "Try a different term or clear the search."
                  : "Create a group chat and it will appear here."
              }
            />
          )}
        </main>

        <AnimatePresence>
          {selectedIds.size > 0 && (
            <motion.footer
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 38 }}
              className="shrink-0 border-t border-white/[0.06] bg-black/40 px-4 py-3 backdrop-blur-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  <span className="font-semibold text-zinc-200">{selectedIds.size}</span>{" "}
                  selected
                  {hiddenSelectedCount > 0 && (
                    <span className="text-zinc-600">
                      {" "}
                      ({hiddenSelectedCount} hidden by filters)
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedIds(new Set())}
                    className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                  >
                    Clear
                  </button>
                  <button
                    onClick={handleExportSelected}
                    className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-white/20 hover:text-zinc-100"
                  >
                    Export
                  </button>
                  <button
                    onClick={handleDeleteSelected}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </motion.footer>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

export default HistoryModal;
