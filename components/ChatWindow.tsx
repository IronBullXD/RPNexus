import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Message } from "../types";
import { useMessageEditing } from "../hooks/useMessageEditing";
import { usePaginatedMessages } from "../hooks/usePaginatedMessages";
import { logger } from "../services/logger";
import { useCharacterStore } from "../store/stores/characterStore";
import { useChatStore } from "../store/stores/chatStore";
import { useSettingsStore } from "../store/stores/settingsStore";
import { useToastStore } from "../store/stores/toastStore";
import { useUIStore } from "../store/stores/uiStore";
import { useWorldStore } from "../store/stores/worldStore";
import Avatar from "./Avatar";
import { DateSeparator } from "./ChatCommon";
import ChatInput from "./ChatInput";
import ChatMessage from "./ChatMessage";
import ChatMessageSkeleton from "./ChatMessageSkeleton";
import ChatSettingsPopover from "./ChatSettingsPopover";
import { Icon } from "./Icon";

interface ChatWindowProps {
  onNavigateToHistory: () => void;
}

const isSameDay = (ts1?: number, ts2?: number) => {
  if (!ts1 || !ts2) return true;
  const d1 = new Date(ts1);
  const d2 = new Date(ts2);

  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

function formatRelativeTime(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const diffDays = Math.floor(diffSeconds / 86400);

  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
      date,
    );
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: now.getFullYear() !== date.getFullYear() ? "numeric" : undefined,
  }).format(date);
}

const HeaderBtn: React.FC<{
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
}> = ({ icon, label, onClick, active }) => (
  <button
    title={label}
    onClick={onClick}
    aria-label={label}
    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-all ${
      active
        ? "bg-crimson-600/15 text-crimson-300 shadow-[0_0_0_1px_rgba(220,38,38,0.3)]"
        : "text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-300"
    }`}
  >
    <Icon name={icon} className="h-[15px] w-[15px]" />
  </button>
);

function ChatWindow({ onNavigateToHistory }: ChatWindowProps) {
  const {
    activeCharacterId,
    activeSessionId,
    resetChatView,
    stopGeneration,
    setActiveSessionId,
    isSelectionModeActive,
    selectedMessageIds,
    toggleSelectionMode,
    toggleMessageSelection,
    requestConfirmation,
    chatDrafts,
    setChatDraft,
    clearChatDraft,
  } = useUIStore();
  const isLoading = useUIStore((state) => state.isLoading);
  const error = useUIStore((state) => state.error);
  const characters = useCharacterStore((state) => state.characters);
  const {
    sessions,
    messages: allMessages,
    newSession,
    setSessionWorld,
    setSessionTemperature,
    setSessionContextSize,
    setSessionMaxOutputTokens,
    setSessionMemoryEnabled,
    deleteMessage,
    regenerateResponse,
    forkChat,
    editMessage,
    sendMessage,
    continueGeneration,
    deleteMultipleMessages,
    setActiveAlternate,
    exportChats,
  } = useChatStore();
  const { userPersona, settings } = useSettingsStore();
  const worlds = useWorldStore((state) => state.worlds);
  const addToast = useToastStore((state) => state.addToast);

  const character = useMemo(
    () => characters.find((item) => item.id === activeCharacterId),
    [characters, activeCharacterId],
  );
  const session = useMemo(
    () => (activeSessionId ? sessions[activeSessionId] : undefined),
    [sessions, activeSessionId],
  );
  const activeWorld = useMemo(
    () => worlds.find((world) => world.id === session?.worldId) ?? null,
    [worlds, session?.worldId],
  );

  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const previousNewestMessageIdRef = useRef<string | null>(null);
  const hydratedDraftSessionIdRef = useRef<string | null>(null);

  const handleEditMessage = useCallback(
    (messageId: string, newContent: string) => {
      if (activeSessionId) editMessage(activeSessionId, messageId, newContent);
    },
    [activeSessionId, editMessage],
  );

  const {
    editingMessageId,
    editingText,
    setEditingText,
    startEditing,
    saveEdit,
    cancelEdit,
  } = useMessageEditing(handleEditMessage);

  useEffect(() => {
    if (character) {
      logger.uiEvent("ChatWindow mounted", {
        characterId: character.id,
        characterName: character.name,
      });
    }

    return () => {
      if (character) {
        logger.uiEvent("ChatWindow unmounted", {
          characterId: character.id,
          characterName: character.name,
        });
      }
    };
  }, [character]);

  const messages = useMemo(() => {
    if (!session) return [];
    return (session.messageIds || [])
      .map((id) => allMessages[id])
      .filter((msg): msg is Message => !!(msg && msg.id));
  }, [session, allMessages]);

  const { displayedMessages, hasMore, loadMore } = usePaginatedMessages(
    messages,
    scrollContainerRef,
  );

  const tokenCount = useMemo(
    () =>
      Math.ceil(messages.reduce((sum, msg) => sum + msg.content.length, 0) / 4),
    [messages],
  );

  const newestMessageId =
    messages.length > 0 ? messages[messages.length - 1].id : null;

  useEffect(() => {
    if (!activeSessionId) {
      if (hydratedDraftSessionIdRef.current !== null) {
        setInput("");
        setUnreadCount(0);
        setShouldAutoScroll(true);
        previousNewestMessageIdRef.current = null;
        hydratedDraftSessionIdRef.current = null;
      }
      return;
    }

    if (hydratedDraftSessionIdRef.current === activeSessionId) return;

    setInput(chatDrafts[activeSessionId] || "");
    setUnreadCount(0);
    setShouldAutoScroll(true);
    previousNewestMessageIdRef.current = null;
    hydratedDraftSessionIdRef.current = activeSessionId;
  }, [activeSessionId, chatDrafts]);

  useEffect(() => {
    if (!activeSessionId) return;

    if (input.length === 0) {
      clearChatDraft(activeSessionId);
      return;
    }

    setChatDraft(activeSessionId, input);
  }, [activeSessionId, input, setChatDraft, clearChatDraft]);

  const handleScroll = useCallback(() => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } =
        scrollContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      setShouldAutoScroll(isNearBottom);
      if (isNearBottom) setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return undefined;

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  useLayoutEffect(() => {
    if (shouldAutoScroll) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [displayedMessages, shouldAutoScroll, isLoading]);

  useEffect(() => {
    if (!newestMessageId) {
      previousNewestMessageIdRef.current = null;
      return;
    }

    if (!previousNewestMessageIdRef.current) {
      previousNewestMessageIdRef.current = newestMessageId;
      return;
    }

    if (previousNewestMessageIdRef.current !== newestMessageId) {
      if (shouldAutoScroll) {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        setUnreadCount(0);
      } else {
        setUnreadCount((count) => count + 1);
      }

      previousNewestMessageIdRef.current = newestMessageId;
    }
  }, [newestMessageId, shouldAutoScroll]);

  const lastMessage = messages.filter((msg) => msg.role !== "system").pop();
  const canSubmit = !!input.trim();
  const canContinue =
    !isLoading && !canSubmit && lastMessage?.role === "assistant";
  const canRegenerate = !isLoading && !canSubmit && lastMessage?.role === "user";

  const lastMessageTimestamp = useMemo(
    () => messages.filter((msg) => msg.role !== "system").pop()?.timestamp,
    [messages],
  );

  const handleAction = useCallback(() => {
    if (isLoading) return;

    setShouldAutoScroll(true);
    setUnreadCount(0);

    if (canSubmit) {
      sendMessage(input.trim());
      setInput("");
      if (activeSessionId) clearChatDraft(activeSessionId);
    } else if (canRegenerate) {
      regenerateResponse(activeSessionId!, lastMessage?.id);
    } else if (canContinue) {
      continueGeneration(activeSessionId!);
    }
  }, [
    isLoading,
    canSubmit,
    canRegenerate,
    canContinue,
    activeSessionId,
    input,
    sendMessage,
    regenerateResponse,
    continueGeneration,
    clearChatDraft,
    lastMessage?.id,
  ]);

  const handleNewChat = useCallback(() => {
    if (character?.id) {
      const newSessionId = newSession(character.id);
      if (newSessionId) setActiveSessionId(newSessionId);
    }
  }, [character, newSession, setActiveSessionId]);

  type DeleteSnapshot = {
    sessionId: string;
    messageIds: string[];
    messages: Record<string, Message>;
  };

  const createDeleteSnapshot = useCallback(
    (targetMessageIds: string[]): DeleteSnapshot | null => {
      if (!activeSessionId) return null;
      const activeSession = sessions[activeSessionId];
      if (!activeSession) return null;

      const idsToRestore = new Set<string>();
      targetMessageIds.forEach((messageId) => {
        const message = allMessages[messageId];
        if (!message) return;
        idsToRestore.add(messageId);
        message.alternates?.ids.forEach((id) => idsToRestore.add(id));
      });

      const messagesSnapshot: Record<string, Message> = {};
      idsToRestore.forEach((id) => {
        const msg = allMessages[id];
        if (msg) messagesSnapshot[id] = msg;
      });

      return {
        sessionId: activeSessionId,
        messageIds: [...activeSession.messageIds],
        messages: messagesSnapshot,
      };
    },
    [activeSessionId, sessions, allMessages],
  );

  const restoreDeleteSnapshot = useCallback((snapshot: DeleteSnapshot) => {
    useChatStore.setState((state) => {
      const activeSession = state.sessions[snapshot.sessionId];
      if (!activeSession) return state;

      return {
        ...state,
        messages: { ...state.messages, ...snapshot.messages },
        sessions: {
          ...state.sessions,
          [snapshot.sessionId]: {
            ...activeSession,
            messageIds: [...snapshot.messageIds],
          },
        },
      };
    });
  }, []);

  const handleDelete = useCallback(
    (messageId: string) => {
      if (!activeSessionId) return;

      const snapshot = createDeleteSnapshot([messageId]);
      deleteMessage(activeSessionId, messageId);

      if (snapshot) {
        addToast("Message deleted.", "warning", 9000, {
          actionLabel: "Undo",
          onAction: () => restoreDeleteSnapshot(snapshot),
        });
      }
    },
    [
      activeSessionId,
      deleteMessage,
      createDeleteSnapshot,
      addToast,
      restoreDeleteSnapshot,
    ],
  );

  const handleRegenerate = useCallback(
    (messageId: string) => {
      if (activeSessionId) regenerateResponse(activeSessionId, messageId);
    },
    [activeSessionId, regenerateResponse],
  );

  const handleFork = useCallback(
    (messageId: string) => {
      if (activeSessionId) forkChat(activeSessionId, messageId);
    },
    [activeSessionId, forkChat],
  );

  const handleDeleteSelected = useCallback(() => {
    if (activeSessionId && selectedMessageIds.length > 0) {
      requestConfirmation(
        () => {
          const snapshot = createDeleteSnapshot(selectedMessageIds);
          deleteMultipleMessages(activeSessionId, selectedMessageIds);
          toggleSelectionMode();

          if (snapshot) {
            addToast(
              `${selectedMessageIds.length} message(s) deleted.`,
              "warning",
              9000,
              {
                actionLabel: "Undo",
                onAction: () => restoreDeleteSnapshot(snapshot),
              },
            );
          }
        },
        "Delete Messages",
        `Delete ${selectedMessageIds.length} selected message(s)? This cannot be undone.`,
        "Delete",
        "danger",
      );
    }
  }, [
    activeSessionId,
    selectedMessageIds,
    requestConfirmation,
    deleteMultipleMessages,
    toggleSelectionMode,
    createDeleteSnapshot,
    addToast,
    restoreDeleteSnapshot,
  ]);

  const handleNavigateAlternate = useCallback(
    (messageId: string, direction: "prev" | "next") => {
      if (activeSessionId) {
        setActiveAlternate(activeSessionId, messageId, direction);
      }
    },
    [activeSessionId, setActiveAlternate],
  );

  if (!character || !session) return null;

  const isReceiving = isLoading && lastMessage?.role === "assistant";
  const showTypingIndicator =
    isLoading && !isReceiving && !lastMessage?.isThinking;

  return (
    <div className="flex-1 bg-[#0e0e0e]">
      <div
        className="relative isolate mx-auto flex h-screen w-full max-w-[860px] flex-col border-x border-white/[0.05]"
        style={{ background: "linear-gradient(180deg, #111111 0%, #0e0e0e 100%)" }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-72"
          style={{
            background:
              "radial-gradient(ellipse 80% 280px at 50% -60px, rgba(220,38,38,0.08) 0%, transparent 100%)",
          }}
        />

        <header className="relative z-40 flex h-[60px] shrink-0 items-center gap-3 border-b border-white/[0.05] bg-[#111111]/90 px-4 backdrop-blur-xl">
          <button
            onClick={resetChatView}
            title="Back"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-500 transition-all hover:border-white/20 hover:text-zinc-200"
          >
            <Icon name="arrow-left" className="h-4 w-4" />
          </button>

          <div className="mx-1 h-4 w-px bg-white/[0.06]" />

          <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
            <div
              className="relative shrink-0 overflow-hidden rounded-[9px] border border-white/[0.10]"
              style={{
                width: 40,
                height: 50,
                boxShadow: "0 4px 14px rgba(0,0,0,0.5)",
              }}
            >
              <Avatar
                src={character.avatar}
                alt={character.name}
                shape="square"
                className="h-full w-full object-cover"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(160deg, rgba(255,255,255,0.07) 0%, transparent 50%)",
                }}
              />
              <span
                className="absolute z-10"
                style={{
                  bottom: 3,
                  right: 3,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "rgb(52,211,153)",
                  border: "2px solid #111111",
                  boxShadow: "0 0 8px rgba(52,211,153,0.7)",
                }}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="whitespace-nowrap text-[15px] font-semibold tracking-[0.005em] text-zinc-100">
                {character.name}
              </span>
              <div
                className="flex items-center gap-1.5"
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: 10,
                  color: "rgba(113,113,122,1)",
                }}
              >
                <span>{tokenCount.toLocaleString()} tokens</span>
                {lastMessageTimestamp && (
                  <>
                    <span className="text-zinc-800">|</span>
                    <span>{formatRelativeTime(lastMessageTimestamp)}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {[
              {
                icon: "new-chat",
                label: "New Chat",
                onClick: handleNewChat,
              },
              {
                icon: "history",
                label: "Chat History",
                onClick: onNavigateToHistory,
              },
              {
                icon: "export",
                label: "Export Chat",
                onClick: () =>
                  activeSessionId && exportChats([activeSessionId], []),
              },
            ].map(({ icon, label, onClick }) => (
              <HeaderBtn
                key={icon}
                icon={icon}
                label={label}
                onClick={onClick}
              />
            ))}

            <div className="mx-1 h-4 w-px bg-white/[0.06]" />

            <HeaderBtn
              icon="check-square"
              label="Select Messages"
              onClick={toggleSelectionMode}
              active={isSelectionModeActive}
            />

            <ChatSettingsPopover
              settings={{
                worldId: session.worldId ?? null,
                temperature: session.temperature ?? settings.temperature,
                contextSize: session.contextSize ?? settings.contextSize,
                maxOutputTokens:
                  session.maxOutputTokens ?? settings.maxOutputTokens,
                memoryEnabled: session.memoryEnabled ?? false,
              }}
              worlds={worlds}
              onSetWorld={(worldId) =>
                activeSessionId &&
                setSessionWorld(activeSessionId, worldId, false)
              }
              onSetTemperature={(temp) =>
                activeSessionId &&
                setSessionTemperature(activeSessionId, temp, false)
              }
              onSetContextSize={(size) =>
                activeSessionId &&
                setSessionContextSize(activeSessionId, size, false)
              }
              onSetMaxOutputTokens={(tokens) =>
                activeSessionId &&
                setSessionMaxOutputTokens(activeSessionId, tokens, false)
              }
              onSetMemoryEnabled={(enabled) =>
                activeSessionId &&
                setSessionMemoryEnabled(activeSessionId, enabled, false)
              }
            />
          </div>
        </header>

        <div
          ref={scrollContainerRef}
          className="relative z-0 flex-1 overflow-y-auto"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "rgba(63,63,70,0.4) transparent",
          }}
        >
          <div className="mx-auto flex w-full max-w-[720px] flex-col px-5 pb-4 pt-6">
            {hasMore && (
              <div className="mb-5 flex justify-center">
                <button
                  onClick={loadMore}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-4 py-1.5 text-[11px] font-medium text-zinc-500 transition-all hover:border-white/[0.14] hover:text-zinc-300"
                >
                  <Icon name="chevron-up" className="h-3 w-3" />
                  Load older messages
                </button>
              </div>
            )}

            {displayedMessages.map((msg, index) => (
              <React.Fragment key={msg.id}>
                {(index === 0 ||
                  !isSameDay(
                    displayedMessages[index - 1].timestamp,
                    msg.timestamp,
                  )) &&
                  msg.timestamp && <DateSeparator timestamp={msg.timestamp} />}
                <ChatMessage
                  message={msg}
                  character={character}
                  userPersona={userPersona}
                  isLastMessage={msg.id === lastMessage?.id}
                  isLoading={isLoading}
                  onDelete={handleDelete}
                  onRegenerate={handleRegenerate}
                  onFork={handleFork}
                  isEditing={msg.id === editingMessageId}
                  editingText={editingText}
                  onSetEditingText={setEditingText}
                  onStartEdit={startEditing}
                  onSaveEdit={saveEdit}
                  onCancelEdit={cancelEdit}
                  world={msg.role === "assistant" ? activeWorld : null}
                  showThinking={settings.showThinking}
                  isSelectionModeActive={isSelectionModeActive}
                  isSelected={selectedMessageIds.includes(msg.id)}
                  onToggleSelection={() => toggleMessageSelection(msg.id)}
                  onNavigateAlternate={(direction) =>
                    handleNavigateAlternate(msg.id, direction)
                  }
                />
              </React.Fragment>
            ))}

            {showTypingIndicator && <ChatMessageSkeleton />}
            <div ref={messagesEndRef} className="h-1" />
          </div>

          {!shouldAutoScroll && (
            <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center">
              <button
                onClick={() => {
                  setShouldAutoScroll(true);
                  setUnreadCount(0);
                  messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
                }}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-[#1a1a1a]/95 px-4 py-2 text-[11px] font-semibold text-zinc-300 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all hover:border-white/20"
              >
                <Icon
                  name="chevron-down"
                  className="h-3.5 w-3.5 text-crimson-400"
                />
                {unreadCount > 0
                  ? `${unreadCount} new message${unreadCount === 1 ? "" : "s"}`
                  : "Jump to latest"}
              </button>
            </div>
          )}
        </div>

        {isSelectionModeActive ? (
          <div className="shrink-0 border-t border-white/[0.05] bg-[#0e0e0e]/80 px-4 py-3 backdrop-blur-xl">
            <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="flex h-5 w-5 items-center justify-center rounded-md border border-crimson-500/40 bg-crimson-600/20 text-[10px] font-bold text-crimson-300">
                  {selectedMessageIds.length}
                </span>
                <span className="font-medium text-zinc-300">
                  {selectedMessageIds.length === 1 ? "message" : "messages"}{" "}
                  selected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleSelectionMode}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-all hover:border-white/20 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteSelected}
                  disabled={selectedMessageIds.length === 0}
                  className="rounded-lg border border-crimson-500/40 bg-crimson-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-all hover:bg-crimson-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Delete Selected
                </button>
              </div>
            </div>
          </div>
        ) : (
          <ChatInput
            input={input}
            setInput={setInput}
            handleAction={handleAction}
            isLoading={isLoading}
            error={error}
            stopGeneration={stopGeneration}
            characterName={character.name}
            canSubmit={canSubmit}
            canContinue={canContinue}
            canRegenerate={canRegenerate}
          />
        )}
      </div>
    </div>
  );
}

export default ChatWindow;
