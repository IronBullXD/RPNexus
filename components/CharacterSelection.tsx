import React, {
  useRef,
  useMemo,
  useState,
  useEffect,
  useCallback,
} from "react";
import { Character } from "../types";
import { Icon } from "./Icon";
import SimpleMarkdown from "./SimpleMarkdown";
import { GM_CHARACTER_ID } from "../constants";
import Avatar from "./Avatar";
import { useUIStore } from "../store/stores/uiStore";
import { useCharacterStore } from "../store/stores/characterStore";
import { useChatStore, GroupSession, Session } from "../store/stores/chatStore";

interface CharacterSelectionProps {
  onNewCharacter: () => void;
  onEditCharacter: (character: Character) => void;
  onNavigateToSettings: () => void;
  onNavigateToHistory: () => void;
  onNavigateToGroupSetup: () => void;
  onNavigateToWorlds: () => void;
  onNavigateToPersona: () => void;
  onNavigateToDebug: () => void;
}

// Helpers
function formatRelativeTime(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const diffDays = Math.floor(diffSeconds / 86400);

  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7)
    return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
      date,
    );
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year:
      now.getFullYear() === date.getFullYear() ? undefined : "numeric",
  }).format(date);
}

type RecentSession = {
  type: "single" | "group";
  id: string;
  characterId?: string;
  title: string;
  avatars: (string | undefined)[];
  lastMessage: string;
  lastMessageDate: string;
  timestamp: number;
};

// Tag accent color
const getTagAccent = (tags: string[] = []): string => {
  const t = tags.map((x) => x.toLowerCase());
  if (t.some((x) => x.includes("sci-fi") || x.includes("cyberpunk")))
    return "from-sky-900/60";
  if (t.some((x) => x.includes("fantasy"))) return "from-emerald-900/60";
  if (t.some((x) => x.includes("horror"))) return "from-violet-900/60";
  if (t.some((x) => x.includes("modern"))) return "from-amber-900/50";
  if (t.some((x) => x.includes("historical"))) return "from-orange-900/50";
  return "from-zinc-900/70";
};

const getTagDot = (tags: string[] = []): string => {
  const t = tags.map((x) => x.toLowerCase());
  if (t.some((x) => x.includes("sci-fi") || x.includes("cyberpunk")))
    return "bg-sky-400";
  if (t.some((x) => x.includes("fantasy"))) return "bg-emerald-400";
  if (t.some((x) => x.includes("horror"))) return "bg-violet-400";
  if (t.some((x) => x.includes("modern"))) return "bg-amber-400";
  if (t.some((x) => x.includes("historical"))) return "bg-orange-400";
  return "bg-zinc-500";
};

// Recent chat card (horizontal strip)
const RecentChatCard: React.FC<{
  session: RecentSession;
  onSelectSingle: (characterId: string, sessionId: string) => void;
  onSelectGroup: (sessionId: string) => void;
}> = React.memo(({ session, onSelectSingle, onSelectGroup }) => {
  const handleClick = useCallback(() => {
    if (session.type === "single" && session.characterId)
      onSelectSingle(session.characterId, session.id);
    else if (session.type === "group") onSelectGroup(session.id);
  }, [session, onSelectSingle, onSelectGroup]);

  return (
    <button
      onClick={handleClick}
      className="group relative flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-left transition-all duration-150 hover:border-white/[0.14] hover:bg-white/[0.05]"
    >
      <div className="relative shrink-0">
        <div className="flex -space-x-2">
          {session.avatars.slice(0, 2).map((avatar, i) => (
            <Avatar
              key={i}
              src={avatar}
              alt=""
              shape="circle"
              className="h-9 w-9 border-2 border-[#0e0e0e] shadow-md"
            />
          ))}
        </div>
        {session.timestamp > Date.now() - 3600_000 && (
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0e0e0e] bg-emerald-400" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-semibold text-zinc-200 transition-colors group-hover:text-white">
            {session.title}
          </span>
          <span className="shrink-0 text-[10px] text-zinc-600">
            {session.lastMessageDate}
          </span>
        </div>
        <p className="mt-0.5 truncate text-[11px] leading-snug text-zinc-500">
          <SimpleMarkdown text={session.lastMessage} />
        </p>
      </div>

      {session.type === "group" && (
        <span className="shrink-0 rounded-full border border-amber-700/50 bg-amber-950/50 px-2 py-px text-[9px] font-bold uppercase tracking-wide text-amber-400">
          Group
        </span>
      )}
    </button>
  );
});
RecentChatCard.displayName = "RecentChatCard";

// Character card
const CharacterCard: React.FC<{
  character: Character;
  onChat: (id: string) => void;
  onEdit: (character: Character) => void;
  onDelete: (id: string) => void;
  onExport: (character: Character) => void;
  onDuplicate: (id: string) => void;
  messageCount: number;
  lastPlayedTimestamp: number;
}> = React.memo(
  ({
    character,
    onChat,
    onEdit,
    onDelete,
    onExport,
    onDuplicate,
    messageCount,
    lastPlayedTimestamp,
  }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node))
          setIsMenuOpen(false);
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleMenuAction = (action: () => void) => {
      action();
      setIsMenuOpen(false);
    };
    const tagAccent = getTagAccent(character.tags);
    const tagDot = getTagDot(character.tags);

    return (
      <div className="group relative flex aspect-[3/4] flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#161616] transition-all duration-300 hover:-translate-y-0.5 hover:border-white/[0.14] hover:shadow-[0_20px_60px_rgb(0_0_0_/_0.5)]">
        {character.avatar ? (
          <img
            src={character.avatar}
            alt={character.name}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1a1a1a]">
            <Icon name="character" className="h-1/3 w-1/3 text-zinc-700" />
          </div>
        )}

        <div
          className={`absolute inset-0 bg-gradient-to-t ${tagAccent} via-black/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />

        <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5">
          {messageCount > 0 && (
            <span className="rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 backdrop-blur-sm">
              {messageCount >= 1000
                ? `${(messageCount / 1000).toFixed(1)}k`
                : messageCount}{" "}
              msgs
            </span>
          )}
          {lastPlayedTimestamp > 0 && (
            <span className="rounded-full border border-white/10 bg-black/60 px-2 py-0.5 text-[10px] font-medium text-zinc-400 backdrop-blur-sm">
              {formatRelativeTime(lastPlayedTimestamp)}
            </span>
          )}
        </div>

        {!character.isImmutable && (
          <div
            ref={menuRef}
            className="absolute right-2.5 top-2.5 z-30 opacity-0 transition-opacity group-hover:opacity-100"
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen((p) => !p);
              }}
              className="rounded-lg border border-white/10 bg-black/60 p-1.5 text-zinc-300 backdrop-blur-sm transition-colors hover:bg-black/80 hover:text-white"
              aria-label="Character actions"
            >
              <Icon name="ellipsis-vertical" className="h-4 w-4" />
            </button>
            {isMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-40 overflow-hidden rounded-xl border border-white/[0.08] bg-[#1a1a1a]/95 py-1 shadow-2xl backdrop-blur-md"
              >
                {[
                  {
                    icon: "edit",
                    label: "Edit",
                    action: () => onEdit(character),
                    cls: "text-zinc-200",
                  },
                  {
                    icon: "duplicate",
                    label: "Duplicate",
                    action: () => onDuplicate(character.id),
                    cls: "text-zinc-200",
                  },
                  {
                    icon: "export",
                    label: "Export",
                    action: () => onExport(character),
                    cls: "text-zinc-200",
                  },
                  {
                    icon: "delete",
                    label: "Delete",
                    action: () => onDelete(character.id),
                    cls: "text-red-400",
                  },
                ].map(({ icon, label, action, cls }) => (
                  <button
                    key={label}
                    onClick={() => handleMenuAction(action)}
                    className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-white/[0.06] ${cls}`}
                    role="menuitem"
                  >
                    <Icon name={icon} className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="relative z-10 mt-auto p-4">
          <div className="mb-2 flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${tagDot}`} />
            {character.tags?.[0] && (
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                {character.tags[0]}
              </span>
            )}
          </div>
          <h3 className="text-base font-bold leading-tight text-white">
            {character.name}
          </h3>
          {character.description && (
            <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-zinc-400">
              {character.description}
            </p>
          )}

          <div className="mt-3 h-0 overflow-hidden transition-all duration-200 group-hover:h-8">
            <button
              onClick={() => onChat(character.id)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/10 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              aria-label={`Chat with ${character.name}`}
            >
              <Icon name="play" className="h-3 w-3" />
              Start Chat
            </button>
          </div>
        </div>

        <button
          onClick={() => onChat(character.id)}
          className="absolute inset-0 z-20"
          aria-label={`Chat with ${character.name}`}
          tabIndex={-1}
        />
      </div>
    );
  },
);
CharacterCard.displayName = "CharacterCard";

// New character card
function NewCharacterCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group relative flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.10] bg-white/[0.01] transition-all duration-200 hover:border-crimson-500/50 hover:bg-crimson-950/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-crimson-500/50"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] transition-all group-hover:border-crimson-500/40 group-hover:bg-crimson-500/10">
        <Icon
          name="add"
          className="h-6 w-6 text-zinc-500 transition-colors group-hover:text-crimson-400"
        />
      </div>
      <p className="mt-3 text-xs font-semibold text-zinc-600 transition-colors group-hover:text-crimson-400">
        New Character
      </p>
    </button>
  );
}

// Nav icon button
const NavBtn: React.FC<{
  icon: string;
  label: string;
  onClick: () => void;
  badge?: number;
}> = ({ icon, label, onClick, badge }) => (
  <button
    onClick={onClick}
    title={label}
    aria-label={label}
    className="relative rounded-lg border border-transparent p-2 text-zinc-500 transition-all hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-zinc-200"
  >
    <Icon name={icon} className="h-4.5 w-4.5" />
    {badge != null && badge > 0 && (
      <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-crimson-500 text-[9px] font-bold text-white">
        {badge > 9 ? "9+" : badge}
      </span>
    )}
  </button>
);

// Sort order type
type SortOrder = "last-played" | "name-asc" | "name-desc";
const RECENT_CHAT_LIMIT = 6;

// Main component
function CharacterSelection({
  onNewCharacter,
  onEditCharacter,
  onNavigateToSettings,
  onNavigateToHistory,
  onNavigateToGroupSetup,
  onNavigateToWorlds,
  onNavigateToPersona,
  onNavigateToDebug,
}: CharacterSelectionProps) {
  const { characters, deleteCharacter, importCharacters, duplicateCharacter } =
    useCharacterStore();
  const {
    sessions,
    groupSessions,
    characterSessions,
    messages: allMessages,
    newSession,
  } = useChatStore();
  const {
    setCurrentView,
    setActiveCharacterId,
    setActiveSessionId,
    setActiveGroupSessionId,
  } = useUIStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("last-played");

  const handleSelectSession = useCallback(
    (characterId: string, sessionId: string) => {
      setActiveCharacterId(characterId);
      setActiveSessionId(sessionId);
      setCurrentView("CHAT");
    },
    [setActiveCharacterId, setActiveSessionId, setCurrentView],
  );

  const handleSelectGroupSession = useCallback(
    (sessionId: string) => {
      setActiveGroupSessionId(sessionId);
      setCurrentView("GROUP_CHAT");
    },
    [setActiveGroupSessionId, setCurrentView],
  );

  const handleStartChat = useCallback(
    (characterId: string) => {
      const sessionId = newSession(characterId);
      if (sessionId) handleSelectSession(characterId, sessionId);
    },
    [newSession, handleSelectSession],
  );

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target?.result as string);
          if (
            Array.isArray(imported) &&
            imported.every((item) => "id" in item && "name" in item)
          ) {
            importCharacters(imported);
          } else {
            alert("Invalid character file format.");
          }
        } catch {
          alert("Failed to parse character file.");
        }
      };
      reader.readAsText(file);
      if (event.target) event.target.value = "";
    }
  };

  const handleExportCharacter = useCallback((character: Character) => {
    try {
      const filename = `${character.name
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase()}_character.json`;
      const blob = new Blob([JSON.stringify([character], null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }, []);

  const { recentSessions } = useMemo(() => {
    const singleSessions = Object.entries(characterSessions || {}).flatMap(
      ([charId, sessionIds]: [string, string[]]) => {
        const char = characters.find((c) => c.id === charId);
        return char
          ? sessionIds
              .map((sessionId) => {
                const s: Session | undefined = sessions[sessionId];
                if (!s || (s.messageIds || []).length === 0) return null;
                const lastMessage =
                  s.messageIds.length > 0
                    ? allMessages[s.messageIds[s.messageIds.length - 1]]
                    : null;
                return {
                  type: "single" as const,
                  id: s.id,
                  characterId: charId,
                  title: char.name,
                  avatars: [char.avatar],
                  lastMessage: lastMessage?.content || "Chat started.",
                  timestamp: lastMessage?.timestamp || 0,
                };
              })
              .filter((s): s is NonNullable<typeof s> => s !== null)
          : [];
      },
    );

    const groupSessionsMapped = Object.values(groupSessions || {})
      .map((s: GroupSession) => {
        const sessionChars = s.characterIds
          .map((id) => characters.find((c) => c.id === id))
          .filter(Boolean) as Character[];
        if ((s.messageIds || []).length === 0) return null;
        const lastMessage =
          s.messageIds.length > 0
            ? allMessages[s.messageIds[s.messageIds.length - 1]]
            : null;
        return {
          type: "group" as const,
          id: s.id,
          title: s.title,
          avatars: sessionChars.map((c) => c.avatar),
          lastMessage: lastMessage?.content || "Group chat started.",
          timestamp: lastMessage?.timestamp || 0,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    const allSessions = [...singleSessions, ...groupSessionsMapped]
      .filter((s) => s.timestamp > 0)
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((s) => ({ ...s, lastMessageDate: formatRelativeTime(s.timestamp) }));

    return { recentSessions: allSessions.slice(0, RECENT_CHAT_LIMIT) };
  }, [characters, sessions, groupSessions, characterSessions, allMessages]);

  const userCharacters = useMemo(
    () => characters.filter((c) => !c.isImmutable),
    [characters],
  );

  const lastPlayedTimestamps = useMemo(() => {
    const timestamps = new Map<string, number>();
    Object.entries(characterSessions || {}).forEach(
      ([charId, sessionIds]: [string, string[]]) => {
        let max = 0;
        sessionIds.forEach((sessionId) => {
          const session = sessions[sessionId];
          if (session?.messageIds?.length) {
            const last = allMessages[session.messageIds[session.messageIds.length - 1]];
            if (last?.timestamp && last.timestamp > max) max = last.timestamp;
          }
        });
        if (max > 0) timestamps.set(charId, max);
      },
    );
    return timestamps;
  }, [characterSessions, sessions, allMessages]);

  const messageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    Object.entries(characterSessions || {}).forEach(
      ([charId, sessionIds]: [string, string[]]) => {
        let total = 0;
        sessionIds.forEach((sessionId) => {
          const session = sessions[sessionId];
          if (session)
            total += (session.messageIds || [])
              .map((id) => allMessages[id])
              .filter((msg) => msg && msg.role !== "system").length;
        });
        counts.set(charId, total);
      },
    );
    return counts;
  }, [characterSessions, sessions, allMessages]);

  const sortedAndFilteredCharacters = useMemo(() => {
    return userCharacters
      .filter((char) =>
        char.name.toLowerCase().includes(searchQuery.toLowerCase()),
      )
      .sort((a, b) => {
        switch (sortOrder) {
          case "name-asc":
            return a.name.localeCompare(b.name);
          case "name-desc":
            return b.name.localeCompare(a.name);
          default:
            return (
              (lastPlayedTimestamps.get(b.id) || 0) -
              (lastPlayedTimestamps.get(a.id) || 0)
            );
        }
      });
  }, [userCharacters, searchQuery, sortOrder, lastPlayedTimestamps]);

  const handleEdit = useCallback(
    (character: Character) => onEditCharacter(character),
    [onEditCharacter],
  );

  const hasContent = userCharacters.length > 0;

  return (
    <div className="flex h-screen w-full flex-col bg-[#0e0e0e] text-zinc-100">
      <header className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#0e0e0e]/90 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-crimson-600 shadow-[0_0_14px_rgb(220_38_38_/_0.4)]">
            <Icon name="play" className="ml-0.5 h-3.5 w-3.5 text-white" />
          </div>
          <span className="text-sm font-bold tracking-wide text-zinc-100">
            Roleplay <span className="text-crimson-400">Nexus</span>
          </span>
        </div>

        <nav className="flex items-center gap-1" aria-label="Main navigation">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileImport}
            className="hidden"
            accept=".json"
          />
          <NavBtn
            icon="import"
            label="Import Characters"
            onClick={() => fileInputRef.current?.click()}
          />
          <NavBtn icon="book-open" label="Worlds" onClick={onNavigateToWorlds} />
          <NavBtn
            icon="history"
            label="Chat History"
            onClick={onNavigateToHistory}
          />
          <NavBtn
            icon="character"
            label="My Persona"
            onClick={onNavigateToPersona}
          />
          <NavBtn
            icon="sliders"
            label="Settings"
            onClick={onNavigateToSettings}
          />
          <NavBtn
            icon="terminal"
            label="Debug Console"
            onClick={onNavigateToDebug}
          />

          <div className="mx-2 h-4 w-px bg-white/[0.08]" />

          <button
            onClick={() => handleStartChat(GM_CHARACTER_ID)}
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-zinc-300 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
          >
            <Icon name="play" className="h-3.5 w-3.5" />
            GM Session
          </button>

          <button
            onClick={onNavigateToGroupSetup}
            className="ml-1 flex items-center gap-1.5 rounded-lg border border-crimson-500/50 bg-crimson-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_0_16px_rgb(220_38_38_/_0.25)] transition-all hover:bg-crimson-500"
          >
            <Icon name="add" className="h-3.5 w-3.5" />
            Group Chat
          </button>
        </nav>
      </header>

      <main className="custom-scrollbar flex-1 overflow-y-auto">
        {!hasContent ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-6">
              <Icon name="character" className="h-12 w-12 text-zinc-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-100">
                Welcome to Roleplay Nexus
              </h2>
              <p className="mt-2 max-w-sm text-sm text-zinc-500">
                Create your first character to begin your story. Every great
                adventure starts here.
              </p>
            </div>
            <button
              onClick={onNewCharacter}
              className="flex items-center gap-2 rounded-xl border border-crimson-500/50 bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-crimson-500"
            >
              <Icon name="add" className="h-4 w-4" />
              Create Your First Character
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-[1600px] space-y-10 px-6 py-8 md:px-8">
            {recentSessions.length > 0 && (
              <section>
                <div className="mb-4 flex items-center gap-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                    Continue
                  </p>
                  <div className="flex-1 border-t border-white/[0.05]" />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {recentSessions.map((session) => (
                    <RecentChatCard
                      key={`${session.type}-${session.id}`}
                      session={session}
                      onSelectSingle={handleSelectSession}
                      onSelectGroup={handleSelectGroupSession}
                    />
                  ))}
                </div>
              </section>
            )}

            <section>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-600">
                    Characters
                  </p>
                  <div className="w-8 border-t border-white/[0.05]" />
                  <span className="text-[11px] text-zinc-700">
                    {sortedAndFilteredCharacters.length}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Icon
                      name="search"
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600"
                    />
                    <input
                      type="text"
                      placeholder="Search characters..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-52 rounded-lg border border-white/[0.08] bg-black/40 py-1.5 pl-9 pr-3 text-xs text-zinc-200 outline-none transition-all placeholder:text-zinc-600 focus:border-white/20 focus:ring-1 focus:ring-white/10"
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
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    aria-label="Sort characters"
                    className="cursor-pointer appearance-none rounded-lg border border-white/[0.08] bg-black/40 px-3 py-1.5 text-xs text-zinc-300 outline-none focus:border-white/20"
                  >
                    <option value="last-played">Last played</option>
                    <option value="name-asc">Name A-Z</option>
                    <option value="name-desc">Name Z-A</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
                <NewCharacterCard onClick={onNewCharacter} />
                {sortedAndFilteredCharacters.map((char) => (
                  <CharacterCard
                    key={char.id}
                    character={char}
                    onChat={handleStartChat}
                    onEdit={handleEdit}
                    onDelete={deleteCharacter}
                    onExport={handleExportCharacter}
                    onDuplicate={duplicateCharacter}
                    messageCount={messageCounts.get(char.id) || 0}
                    lastPlayedTimestamp={lastPlayedTimestamps.get(char.id) || 0}
                  />
                ))}
              </div>

              {searchQuery && sortedAndFilteredCharacters.length === 0 && (
                <div className="mt-10 flex flex-col items-center gap-2 text-center">
                  <Icon name="search" className="h-8 w-8 text-zinc-700" />
                  <p className="text-sm text-zinc-500">
                    No characters match "{searchQuery}"
                  </p>
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-xs text-zinc-600 underline underline-offset-2 transition-colors hover:text-zinc-400"
                  >
                    Clear search
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default CharacterSelection;
