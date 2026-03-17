import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
} from "react";
import { Character, Message, World, Persona } from "../types";
import { Icon, IconButton } from "./Icon";
import SimpleMarkdown from "./SimpleMarkdown";
import { useMessageEditing } from "../hooks/useMessageEditing";
import Avatar from "./Avatar";
import ChatSettingsPopover from "./ChatSettingsPopover";
import { usePaginatedMessages } from "../hooks/usePaginatedMessages";
import { DateSeparator, SystemMessage, ActionButton } from "./ChatCommon";
import ChatMessageSkeleton from "./ChatMessageSkeleton";
import { useUIStore } from "../store/stores/uiStore";
import { useChatStore } from "../store/stores/chatStore";
import { useCharacterStore } from "../store/stores/characterStore";
import { useSettingsStore } from "../store/stores/settingsStore";
import { useWorldStore } from "../store/stores/worldStore";
import { useToastStore } from "../store/stores/toastStore";

interface GroupChatWindowProps {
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

interface EditableGroupChatMessageProps {
  message: Message;
  characterMap: Map<string, Character>;
  userPersona: Persona | null;
  isLastMessage: boolean;
  isLoading: boolean;
  onDelete: (messageId: string) => void;
  onRegenerate: () => void;
  onFork: (messageId: string) => void;
  isEditing: boolean;
  editingText: string;
  onSetEditingText: (text: string) => void;
  onStartEdit: (message: Message) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  world: World | null;
  isSelectionModeActive: boolean;
  isSelected: boolean;
  onToggleSelection: () => void;
}

const EditableGroupChatMessage = React.memo(function EditableGroupChatMessage({
  message,
  characterMap,
  userPersona,
  isLastMessage,
  isLoading,
  onDelete,
  onRegenerate,
  onFork,
  isEditing,
  editingText,
  onSetEditingText,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  world,
  isSelectionModeActive,
  isSelected,
  onToggleSelection,
}: EditableGroupChatMessageProps) {
  const isUser = message.role === "user";
  const speakingCharacter =
    !isUser && message.characterId
      ? characterMap.get(message.characterId)
      : null;
  const avatar = isUser ? userPersona?.avatar : speakingCharacter?.avatar;
  const name = speakingCharacter?.name;
  const editTextAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && editTextAreaRef.current) {
      editTextAreaRef.current.focus();
      const el = editTextAreaRef.current;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [isEditing]);

  useEffect(() => {
    const el = editTextAreaRef.current;
    if (el && isEditing) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [editingText, isEditing]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSaveEdit();
      }
      if (e.key === "Escape") {
        onCancelEdit();
      }
    },
    [onSaveEdit, onCancelEdit],
  );

  if (message.role === "system") {
    return <SystemMessage message={message} />;
  }

  return (
    <div
      className={`group flex items-start gap-3 my-5 animate-message-in relative ${
        isUser ? "flex-row-reverse" : ""
      } ${isSelectionModeActive ? "cursor-pointer" : ""}`}
      onClick={isSelectionModeActive ? onToggleSelection : undefined}
    >
      {/* Selection overlay */}
      {isSelected && (
        <div className="absolute inset-y-0 -left-4 -right-4 bg-crimson-900/20 border-y border-crimson-800 pointer-events-none rounded-lg z-0"></div>
      )}

      {/* Checkbox */}
      {isSelectionModeActive && (
        <div className="relative z-10 flex-shrink-0 self-center">
          <div
            className={`w-5 h-5 border-2 rounded-md flex items-center justify-center transition-colors ${isSelected ? "bg-crimson-500 border-crimson-400" : "bg-slate-800 border-slate-600"}`}
          >
            {isSelected && (
              <Icon name="checkmark" className="w-4 h-4 text-white" />
            )}
          </div>
        </div>
      )}

      <Avatar
        src={avatar}
        alt={name || "User"}
        shape="square"
        className="w-10 h-10 mt-1 relative z-10"
      />
      <div
        className={`flex-1 min-w-0 flex flex-col ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {!isUser && name && (
          <p className="text-sm text-slate-400 mb-1 ml-3 font-semibold">
            {name}
          </p>
        )}
        <div
          className={`p-4 rounded-2xl max-w-2xl lg:max-w-3xl relative z-10 ${
            isUser
              ? "bg-slate-700 text-white rounded-tr-lg chat-bubble-right"
              : "bg-slate-800 text-slate-200 rounded-tl-lg chat-bubble-left"
          }`}
        >
          {!isEditing && !isSelectionModeActive && (
            <div
              className={`absolute flex items-center gap-0.5 p-1 bg-slate-900/70 backdrop-blur-sm border border-slate-700/50 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${
                isUser ? "left-4 -top-4" : "right-4 -top-4"
              }`}
            >
              <ActionButton
                icon="fork"
                label="Fork Chat"
                onClick={() => onFork(message.id)}
              />
              <ActionButton
                icon="delete"
                label="Delete Message"
                onClick={() => onDelete(message.id)}
              />
              <ActionButton
                icon="edit"
                label="Edit Message"
                onClick={() => onStartEdit(message)}
              />
              {!isUser && isLastMessage && (
                <ActionButton
                  icon="redo"
                  label="Regenerate"
                  onClick={onRegenerate}
                  disabled={isLoading}
                  className={isLoading ? "animate-spin" : ""}
                />
              )}
            </div>
          )}
          {isEditing ? (
            <div className="animate-fade-in" style={{ minWidth: "150px" }}>
              <div className="grid">
                <div
                  aria-hidden="true"
                  className="invisible whitespace-pre-wrap break-words col-start-1 row-start-1 text-base leading-loose"
                >
                  {editingText || " "}
                  {"\u00A0"}
                </div>
                <textarea
                  ref={editTextAreaRef}
                  value={editingText}
                  onChange={(e) => onSetEditingText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className={`col-start-1 row-start-1 text-base bg-transparent border-0 focus:ring-0 resize-none w-full outline-none p-0 m-0 leading-loose ${
                    isUser ? "text-white" : "text-slate-200"
                  }`}
                  rows={1}
                  spellCheck={false}
                />
              </div>
              <div
                className={`flex justify-end gap-2 items-center pt-2 mt-2 border-t ${
                  isUser ? "border-white/20" : "border-slate-700/50"
                }`}
              >
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    isUser
                      ? "text-white bg-white/10 hover:bg-white/20"
                      : "text-slate-300 bg-slate-700/50 hover:bg-slate-700"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onSaveEdit}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    isUser
                      ? "text-crimson-600 bg-white hover:bg-slate-200"
                      : "text-white bg-crimson-600 hover:bg-crimson-500"
                  }`}
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="text-base whitespace-pre-wrap leading-loose break-words">
              <SimpleMarkdown text={message.content} world={world} />
              {isLastMessage && isLoading && message.role === "assistant" && (
                <span className="inline-block w-1 h-4 bg-slate-400 ml-1 animate-pulse" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

function formatRelativeTime(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const diffDays = Math.floor(diffSeconds / 86400);

  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;

  const isSameYear = now.getFullYear() === date.getFullYear();

  if (diffDays === 1) return `Yesterday`;
  if (diffDays < 7)
    return new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(date);

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: isSameYear ? undefined : "numeric",
  }).format(date);
}

function GroupChatWindow({ onNavigateToHistory }: GroupChatWindowProps) {
  const {
    activeGroupSessionId,
    isLoading,
    error,
    setCurrentView,
    stopGeneration,
    isSelectionModeActive,
    selectedMessageIds,
    toggleSelectionMode,
    toggleMessageSelection,
    requestConfirmation,
    groupChatDrafts,
    setGroupChatDraft,
    clearGroupChatDraft,
  } = useUIStore();
  const {
    groupSessions,
    messages: allMessages,
    setSessionWorld,
    setSessionTemperature,
    setSessionContextSize,
    setSessionMaxOutputTokens,
    setSessionMemoryEnabled,
    editGroupMessage,
    deleteGroupMessage,
    deleteMultipleGroupMessages,
    regenerateGroupResponse,
    forkGroupChat,
    sendGroupMessage,
    continueGroupGeneration,
    exportChats,
  } = useChatStore();

  const characters = useCharacterStore((state) => state.characters);
  const { userPersona, settings } = useSettingsStore();
  const worlds = useWorldStore((state) => state.worlds);
  const addToast = useToastStore((state) => state.addToast);

  const session = useMemo(
    () => (activeGroupSessionId ? groupSessions[activeGroupSessionId] : null),
    [groupSessions, activeGroupSessionId],
  );

  const activeWorld = useMemo(
    () => worlds.find((w) => w.id === session?.worldId) ?? null,
    [worlds, session?.worldId],
  );

  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const previousNewestMessageIdRef = useRef<string | null>(null);
  const hydratedDraftSessionIdRef = useRef<string | null>(null);

  const handleEditMessage = useCallback(
    (messageId: string, newContent: string) => {
      if (activeGroupSessionId) {
        editGroupMessage(activeGroupSessionId, messageId, newContent);
      }
    },
    [activeGroupSessionId, editGroupMessage],
  );

  const {
    editingMessageId,
    editingText,
    setEditingText,
    startEditing,
    saveEdit,
    cancelEdit,
  } = useMessageEditing(handleEditMessage);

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

  const characterMap: Map<string, Character> = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters],
  );
  const tokenCount = useMemo(
    () =>
      Math.ceil(messages.reduce((sum, msg) => sum + msg.content.length, 0) / 4),
    [messages],
  );

  const newestMessageId =
    messages.length > 0 ? messages[messages.length - 1].id : null;

  useEffect(() => {
    if (!activeGroupSessionId) {
      if (hydratedDraftSessionIdRef.current !== null) {
        setInput("");
        setUnreadCount(0);
        setShouldAutoScroll(true);
        previousNewestMessageIdRef.current = null;
        hydratedDraftSessionIdRef.current = null;
      }
      return;
    }

    if (hydratedDraftSessionIdRef.current === activeGroupSessionId) {
      return;
    }

    setInput(groupChatDrafts[activeGroupSessionId] || "");
    setUnreadCount(0);
    setShouldAutoScroll(true);
    previousNewestMessageIdRef.current = null;
    hydratedDraftSessionIdRef.current = activeGroupSessionId;
  }, [activeGroupSessionId, groupChatDrafts]);

  useEffect(() => {
    if (!activeGroupSessionId) return;
    if (input.length === 0) {
      clearGroupChatDraft(activeGroupSessionId);
      return;
    }
    setGroupChatDraft(activeGroupSessionId, input);
  }, [activeGroupSessionId, input, setGroupChatDraft, clearGroupChatDraft]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCurrentView("CHARACTER_SELECTION");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setCurrentView]);

  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } =
      scrollContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
    setShouldAutoScroll(isNearBottom);
    if (isNearBottom) {
      setUnreadCount(0);
    }
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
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

  useEffect(() => {
    if (textareaRef.current) {
      const maxHeight = 160;
      textareaRef.current.style.height = "auto";
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.max(
        44,
        Math.min(scrollHeight, maxHeight),
      )}px`;
      textareaRef.current.style.overflowY =
        scrollHeight > maxHeight ? "auto" : "hidden";
    }
  }, [input]);

  const lastMessage = messages.filter((m) => m.role !== "system").pop();
  const canSubmit = !!input.trim();
  const canContinue =
    !isLoading && !canSubmit && lastMessage?.role === "assistant";
  const canRegenerate =
    !isLoading && !canSubmit && lastMessage?.role === "user";

  const handleAction = useCallback(() => {
    if (isLoading) return;
    setShouldAutoScroll(true);
    setUnreadCount(0);
    if (canSubmit) {
      sendGroupMessage(input.trim());
      setInput("");
      if (activeGroupSessionId) {
        clearGroupChatDraft(activeGroupSessionId);
      }
    } else if (canRegenerate) {
      regenerateGroupResponse();
    } else if (canContinue) {
      continueGroupGeneration();
    }
  }, [
    isLoading,
    canSubmit,
    canRegenerate,
    canContinue,
    input,
    sendGroupMessage,
    regenerateGroupResponse,
    continueGroupGeneration,
    activeGroupSessionId,
    clearGroupChatDraft,
  ]);

  const handleFormSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      handleAction();
    },
    [handleAction],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleAction();
      }
    },
    [handleAction],
  );

  const lastMessageTimestamp = useMemo(() => {
    const lastMsg = messages.filter((m) => m.role !== "system").pop();
    return lastMsg?.timestamp;
  }, [messages]);

  type GroupDeleteSnapshot = {
    sessionId: string;
    messageIds: string[];
    messages: Record<string, Message>;
  };

  const createDeleteSnapshot = useCallback(
    (targetMessageIds: string[]): GroupDeleteSnapshot | null => {
      if (!activeGroupSessionId) return null;
      const activeSession = groupSessions[activeGroupSessionId];
      if (!activeSession) return null;

      const idsToRestore = new Set<string>();
      targetMessageIds.forEach((messageId) => {
        const message = allMessages[messageId];
        if (!message) return;
        idsToRestore.add(messageId);
        message.alternates?.ids.forEach((alternateId) =>
          idsToRestore.add(alternateId),
        );
      });

      const messagesSnapshot: Record<string, Message> = {};
      idsToRestore.forEach((id) => {
        const message = allMessages[id];
        if (message) {
          messagesSnapshot[id] = message;
        }
      });

      return {
        sessionId: activeGroupSessionId,
        messageIds: [...activeSession.messageIds],
        messages: messagesSnapshot,
      };
    },
    [activeGroupSessionId, groupSessions, allMessages],
  );

  const restoreDeleteSnapshot = useCallback((snapshot: GroupDeleteSnapshot) => {
    useChatStore.setState((state) => {
      const activeSession = state.groupSessions[snapshot.sessionId];
      if (!activeSession) return state;
      return {
        ...state,
        messages: { ...state.messages, ...snapshot.messages },
        groupSessions: {
          ...state.groupSessions,
          [snapshot.sessionId]: {
            ...activeSession,
            messageIds: [...snapshot.messageIds],
          },
        },
      };
    });
  }, []);

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      if (!activeGroupSessionId) return;
      const snapshot = createDeleteSnapshot([messageId]);
      deleteGroupMessage(activeGroupSessionId, messageId);
      if (snapshot) {
        addToast("Message deleted.", "warning", 9000, {
          actionLabel: "Undo",
          onAction: () => restoreDeleteSnapshot(snapshot),
        });
      }
    },
    [
      activeGroupSessionId,
      deleteGroupMessage,
      createDeleteSnapshot,
      addToast,
      restoreDeleteSnapshot,
    ],
  );

  const handleDeleteSelected = useCallback(() => {
    if (activeGroupSessionId && selectedMessageIds.length > 0) {
      requestConfirmation(
        () => {
          const snapshot = createDeleteSnapshot(selectedMessageIds);
          deleteMultipleGroupMessages(activeGroupSessionId, selectedMessageIds);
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
        `Are you sure you want to delete ${selectedMessageIds.length} selected message(s)? This action cannot be undone.`,
        "Delete",
        "danger",
      );
    }
  }, [
    activeGroupSessionId,
    selectedMessageIds,
    requestConfirmation,
    deleteMultipleGroupMessages,
    toggleSelectionMode,
    createDeleteSnapshot,
    addToast,
    restoreDeleteSnapshot,
  ]);

  if (!session) return null;

  const sessionCharacters = characters.filter((c) =>
    session.characterIds.includes(c.id),
  );
  const avatarSlice = sessionCharacters.slice(0, 3);
  const isReceiving = isLoading && lastMessage?.role === "assistant";
  const showTypingIndicator = isLoading && !isReceiving;

  const buttonLabel = canSubmit
    ? "Send message"
    : canContinue
      ? "Continue generation"
      : canRegenerate
        ? "Regenerate response"
        : "Send message";

  const buttonIcon = canSubmit
    ? "send"
    : canContinue
      ? "ellipsis-horizontal"
      : canRegenerate
        ? "redo"
        : "send";

  const canDoAction = canSubmit || canContinue || canRegenerate;
  const isContinueMode = canContinue && !canSubmit && !canRegenerate;
  const isRegenerateMode = canRegenerate && !canSubmit;
  const actionButtonTone = isContinueMode
    ? "bg-sky-600 hover:bg-sky-500 shadow-sky-900/50"
    : isRegenerateMode
      ? "bg-amber-600 hover:bg-amber-500 shadow-amber-900/50"
      : "bg-crimson-600 hover:bg-crimson-500 shadow-crimson-900/50";

  return (
    <div className="flex h-screen flex-1 flex-col bg-transparent isolate">
      <header className="relative z-40 flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950/70 p-3 shadow-lg backdrop-blur-sm">
        <div className="flex items-center gap-1 shrink-0">
          <IconButton
            icon="arrow-left"
            label="Back (Esc)"
            tooltipAlign="left"
            onClick={() => setCurrentView("CHARACTER_SELECTION")}
          />
        </div>

        <div className="flex-1 flex justify-center items-center gap-3 overflow-hidden min-w-0 mx-4">
          <div className="flex -space-x-5 shrink-0">
            {avatarSlice.map((char) => (
              <Avatar
                key={char.id}
                src={char.avatar}
                alt={char.name}
                shape="square"
                className="w-10 h-10 border-2 border-slate-950"
              />
            ))}
          </div>
          <div className="flex flex-col items-start overflow-hidden min-w-0">
            <h2 className="font-display text-lg leading-tight truncate uppercase tracking-wider">
              {session.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono shrink-0">
              <span>{tokenCount} tokens</span>
              {lastMessageTimestamp && (
                <>
                  <span className="text-slate-700">|</span>
                  <span>{formatRelativeTime(lastMessageTimestamp)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <IconButton
            icon="history"
            label="Chat History"
            onClick={() => onNavigateToHistory()}
          />
          <IconButton
            icon="export"
            label="Export Chat"
            onClick={() =>
              activeGroupSessionId && exportChats([], [activeGroupSessionId])
            }
          />
          <IconButton
            icon="check-square"
            label="Select Messages"
            onClick={toggleSelectionMode}
            className={
              isSelectionModeActive ? "bg-crimson-600/50 text-white" : ""
            }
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
              activeGroupSessionId &&
              setSessionWorld(activeGroupSessionId, worldId, true)
            }
            onSetTemperature={(temp) =>
              activeGroupSessionId &&
              setSessionTemperature(activeGroupSessionId, temp, true)
            }
            onSetContextSize={(size) =>
              activeGroupSessionId &&
              setSessionContextSize(activeGroupSessionId, size, true)
            }
            onSetMaxOutputTokens={(tokens) =>
              activeGroupSessionId &&
              setSessionMaxOutputTokens(activeGroupSessionId, tokens, true)
            }
            onSetMemoryEnabled={(enabled) =>
              activeGroupSessionId &&
              setSessionMemoryEnabled(activeGroupSessionId, enabled, true)
            }
          />
        </div>
      </header>

      <div
        ref={scrollContainerRef}
        className="relative z-0 flex-1 overflow-y-auto custom-scrollbar"
      >
        <div className="max-w-4xl w-full mx-auto px-4 md:px-5">
          <div className="my-6 p-5 bg-slate-800/50 rounded-lg border border-slate-700 flex gap-4 items-start">
            <Icon
              name="book-open"
              className="w-6 h-6 text-slate-400 shrink-0 mt-1"
            />
            <div>
              <h3 className="font-bold text-slate-200 font-display tracking-wider">
                SCENARIO
              </h3>
              <p className="text-sm text-slate-300 mt-1 whitespace-pre-wrap">
                {session.scenario}
              </p>
            </div>
          </div>
          {hasMore && (
            <div className="text-center my-4 animate-fade-in">
              <button
                onClick={() => loadMore()}
                className="px-4 py-2 text-sm font-semibold text-crimson-300 bg-crimson-900/50 border border-crimson-700/70 rounded-full hover:bg-crimson-800/50 transition-colors shadow-inner shadow-crimson-900/50"
              >
                Show Older Messages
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
              <EditableGroupChatMessage
                message={msg}
                characterMap={characterMap}
                userPersona={userPersona}
                isLastMessage={msg.id === lastMessage?.id}
                isLoading={isLoading}
                onDelete={handleDeleteMessage}
                onRegenerate={() => regenerateGroupResponse()}
                onFork={(messageId) =>
                  activeGroupSessionId &&
                  forkGroupChat(activeGroupSessionId, messageId)
                }
                isEditing={msg.id === editingMessageId}
                editingText={editingText}
                onSetEditingText={setEditingText}
                onStartEdit={startEditing}
                onSaveEdit={saveEdit}
                onCancelEdit={cancelEdit}
                world={msg.role === "assistant" ? activeWorld : null}
                isSelectionModeActive={isSelectionModeActive}
                isSelected={selectedMessageIds.includes(msg.id)}
                onToggleSelection={() => toggleMessageSelection(msg.id)}
              />
            </React.Fragment>
          ))}
          {showTypingIndicator && <ChatMessageSkeleton />}
          <div ref={messagesEndRef} />
        </div>

        {!shouldAutoScroll && (
          <div className="sticky bottom-4 flex justify-center z-20 pointer-events-none">
            <button
              onClick={() => {
                setShouldAutoScroll(true);
                setUnreadCount(0);
                messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="pointer-events-auto bg-slate-800/80 backdrop-blur-md text-white px-4 py-2 rounded-full shadow-lg border border-slate-700 hover:bg-slate-700 transition-all flex items-center gap-2 text-sm font-medium animate-bounce"
            >
              <Icon name="chevron-down" className="w-4 h-4" />
              {unreadCount > 0
                ? `${unreadCount} new message${unreadCount === 1 ? "" : "s"}`
                : "Scroll to Bottom"}
            </button>
          </div>
        )}
      </div>

      {isSelectionModeActive ? (
        <div className="px-3 pb-3 pt-2 mt-auto">
          <div className="max-w-4xl w-full mx-auto bg-slate-900/80 backdrop-blur-sm p-3 rounded-lg border border-slate-700/50 flex justify-between items-center">
            <span className="font-semibold text-slate-300">
              {selectedMessageIds.length} message(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleSelectionMode}
                className="px-4 py-2 text-sm font-semibold text-slate-300 bg-slate-700/50 border border-slate-600 hover:bg-slate-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSelected}
                disabled={selectedMessageIds.length === 0}
                className="px-4 py-2 text-sm font-semibold text-white bg-ember-600 hover:bg-ember-500 rounded-lg transition-colors border border-ember-400/50 shadow-md shadow-ember-900/50 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed disabled:shadow-none disabled:border-slate-600"
              >
                Delete Selected
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="px-3 pb-3 pt-2 mt-auto">
          <div className="max-w-4xl w-full mx-auto">
            {error && (
              <p className="text-red-400 text-sm mb-2 text-center bg-red-900/50 border border-red-500/50 p-2 rounded-md">
                {error}
              </p>
            )}
            <form onSubmit={handleFormSubmit} className="w-full">
              <div className="flex items-end gap-2 w-full bg-slate-950/95 border-2 border-slate-700 rounded-full px-2 py-1 transition-all duration-200 focus-within:ring-2 focus-within:ring-crimson-500 focus-within:border-crimson-500">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Send a message to the group..."
                  className="flex-1 bg-transparent border-0 px-3 py-2 resize-none outline-none text-base text-slate-100 placeholder-slate-600 custom-scrollbar min-h-[2.75rem] overflow-y-hidden"
                  rows={1}
                  disabled={isLoading}
                />
                {isLoading ? (
                  <button
                    type="button"
                    onClick={() => stopGeneration()}
                    className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full bg-ember-600 text-white hover:bg-ember-500 transition-colors shadow-lg shadow-ember-900/50"
                    aria-label="Stop generation"
                  >
                    <Icon name="stop" className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!canDoAction}
                    className={`group/action relative shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-white transition-all duration-200 border border-white/10 shadow-lg ${
                      canDoAction
                        ? actionButtonTone
                        : "bg-slate-700 text-slate-400 cursor-not-allowed shadow-none border-slate-600/70"
                    }`}
                    aria-label={buttonLabel}
                  >
                    {canDoAction && (
                      <span
                        className={`pointer-events-none absolute inset-0 rounded-full animate-pulse ${
                          isContinueMode ? "bg-sky-300/20" : "bg-crimson-300/20"
                        }`}
                      />
                    )}
                    {isContinueMode ? (
                      <span className="relative z-10 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"
                          style={{ animationDelay: "120ms" }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"
                          style={{ animationDelay: "240ms" }}
                        />
                      </span>
                    ) : (
                      <Icon
                        name={buttonIcon}
                        className={`relative z-10 w-5 h-5 transition-transform duration-200 ${
                          canSubmit
                            ? "group-hover/action:-translate-y-0.5 group-hover/action:translate-x-0.5"
                            : isRegenerateMode
                              ? "group-hover/action:rotate-45"
                              : ""
                        }`}
                      />
                    )}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default GroupChatWindow;
