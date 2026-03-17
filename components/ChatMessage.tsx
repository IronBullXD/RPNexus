import React, { useCallback, useEffect, useRef, useState } from "react";
import { Character, Message, Persona, World } from "../types";
import Avatar from "./Avatar";
import { SystemMessage } from "./ChatCommon";
import { Icon } from "./Icon";
import SimpleMarkdown from "./SimpleMarkdown";
import ThinkingProcessDisplay from "./ThinkingProcessDisplay";
import { Tooltip } from "./Tooltip";

interface ChatMessageProps {
  message: Message;
  character: Character | null;
  userPersona: Persona | null;
  isLastMessage: boolean;
  isLoading: boolean;
  onDelete: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
  onFork: (messageId: string) => void;
  isEditing: boolean;
  editingText: string;
  onSetEditingText: (text: string) => void;
  onStartEdit: (message: Message) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  world: World | null;
  showThinking: boolean;
  isSelectionModeActive: boolean;
  isSelected: boolean;
  onToggleSelection: () => void;
  onNavigateAlternate: (direction: "prev" | "next") => void;
}

const formatMessageTime = (timestamp?: number): string => {
  if (!timestamp) return "";
  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);

  if (diffSeconds < 60) return "just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
};

const ToolbarButton: React.FC<{
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}> = ({ icon, label, onClick, disabled = false, danger = false }) => (
  <Tooltip content={label} position="top">
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
        danger
          ? "text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
          : "text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-200"
      } disabled:opacity-30`}
      aria-label={label}
    >
      <Icon name={icon} className="h-3.5 w-3.5" />
    </button>
  </Tooltip>
);

const ChatMessage = React.memo(function ChatMessage({
  message,
  character,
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
  showThinking,
  isSelectionModeActive,
  isSelected,
  onToggleSelection,
  onNavigateAlternate,
}: ChatMessageProps) {
  const isUser = message.role === "user";
  const avatar = isUser ? userPersona?.avatar : character?.avatar;
  const senderName = isUser
    ? userPersona?.name || "You"
    : character?.name || "Assistant";
  const isError = message.content.startsWith("Error:");
  const editTextAreaRef = useRef<HTMLTextAreaElement>(null);
  const toolbarTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toolbarVisible, setToolbarVisible] = useState(false);

  const { alternates } = message;
  const hasAlternates = !!alternates && alternates.ids.length > 1;
  const canGoPrev = hasAlternates && alternates.activeIndex > 0;
  const canGoNext =
    hasAlternates && alternates.activeIndex < alternates.ids.length - 1;

  useEffect(() => {
    if (isEditing && editTextAreaRef.current) {
      editTextAreaRef.current.focus();
      const element = editTextAreaRef.current;
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    }
  }, [isEditing]);

  useEffect(() => {
    const element = editTextAreaRef.current;
    if (element && isEditing) {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    }
  }, [editingText, isEditing]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        onSaveEdit();
      }
      if (event.key === "Escape") onCancelEdit();
    },
    [onSaveEdit, onCancelEdit],
  );

  const clearTimer = useCallback(() => {
    if (toolbarTimerRef.current) {
      clearTimeout(toolbarTimerRef.current);
      toolbarTimerRef.current = null;
    }
  }, []);

  const showToolbar = useCallback(() => {
    clearTimer();
    setToolbarVisible(true);
  }, [clearTimer]);

  const hideToolbarDelayed = useCallback(() => {
    clearTimer();
    toolbarTimerRef.current = setTimeout(() => setToolbarVisible(false), 160);
  }, [clearTimer]);

  useEffect(() => {
    if (isEditing || message.isThinking || isSelectionModeActive) {
      setToolbarVisible(false);
      clearTimer();
    }
  }, [isEditing, message.isThinking, isSelectionModeActive, clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  if (message.role === "system") return <SystemMessage message={message} />;

  return (
    <div
      className={`group relative mb-3 flex items-start gap-3 px-1 transition-colors duration-150 ${
        isUser ? "flex-row-reverse" : ""
      } ${isSelectionModeActive ? "cursor-pointer" : ""} ${
        isSelected ? "rounded-xl bg-crimson-950/20" : ""
      }`}
      onClick={isSelectionModeActive ? onToggleSelection : undefined}
    >
      {isSelected && (
        <div className="pointer-events-none absolute inset-0 rounded-xl border border-crimson-500/25" />
      )}

      {isSelectionModeActive && (
        <div className="relative z-10 mt-2 shrink-0 self-start">
          <div
            className={`flex h-4 w-4 items-center justify-center rounded-md border transition-colors ${
              isSelected
                ? "border-crimson-400 bg-crimson-600/50"
                : "border-white/20 bg-white/[0.04]"
            }`}
          >
            {isSelected && (
              <Icon name="checkmark" className="h-3 w-3 text-white" />
            )}
          </div>
        </div>
      )}

      <Avatar
        src={avatar}
        alt={senderName}
        shape="square"
        className="relative z-10 mt-1 h-9 w-7 shrink-0 rounded-[7px] border border-white/[0.08] object-cover"
      />

      <div
        className={`relative z-10 flex flex-col ${
          isUser ? "items-end" : "items-start"
        }`}
        style={{ maxWidth: "70%" }}
        onMouseEnter={showToolbar}
        onMouseLeave={hideToolbarDelayed}
      >
        {!isEditing && !message.isThinking && !isSelectionModeActive && (
          <div
            className={`absolute z-30 flex items-center gap-0.5 rounded-xl border border-white/[0.09] bg-[#1c1c1c]/95 px-1 py-1 shadow-[0_4px_24px_rgb(0_0_0_/_0.6)] backdrop-blur-md transition-all duration-150 ${
              toolbarVisible
                ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                : "pointer-events-none translate-y-1 scale-[0.97] opacity-0"
            }`}
            style={{
              bottom: "calc(100% + 6px)",
              ...(isUser ? { right: 36 } : { left: 36 }),
            }}
            onClick={(event) => event.stopPropagation()}
            onMouseEnter={showToolbar}
            onMouseLeave={hideToolbarDelayed}
          >
            {isUser && (
              <>
                <ToolbarButton
                  icon="edit"
                  label="Edit"
                  onClick={() => onStartEdit(message)}
                />
                <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />
              </>
            )}
            <ToolbarButton
              icon="redo"
              label="Regenerate"
              onClick={() => onRegenerate(message.id)}
              disabled={isLoading}
            />
            <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />
            <ToolbarButton
              icon="fork"
              label="Fork"
              onClick={() => onFork(message.id)}
            />
            <div className="mx-0.5 h-3.5 w-px bg-white/[0.08]" />
            <ToolbarButton
              icon="delete"
              label="Delete"
              onClick={() => onDelete(message.id)}
              danger
            />
          </div>
        )}

        <div
          className={`mb-1.5 flex items-center gap-1.5 px-0.5 ${
            isUser ? "flex-row-reverse" : ""
          }`}
        >
          <span className="text-[11px] font-semibold text-zinc-400">
            {senderName}
          </span>
          {message.timestamp && (
            <span
              className="text-[10px] text-zinc-700"
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              {formatMessageTime(message.timestamp)}
            </span>
          )}
        </div>

        {!isUser && hasAlternates && alternates && !isSelectionModeActive && (
          <div className="mb-1.5 flex items-center gap-1 self-start rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] text-zinc-500">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onNavigateAlternate("prev");
              }}
              disabled={!canGoPrev}
              className="rounded p-0.5 transition-colors hover:text-zinc-200 disabled:opacity-25"
            >
              <Icon name="chevron-left" className="h-3 w-3" />
            </button>
            <span className="font-mono text-[10px]">
              {alternates.activeIndex + 1}/{alternates.ids.length}
            </span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onNavigateAlternate("next");
              }}
              disabled={!canGoNext}
              className="rounded p-0.5 transition-colors hover:text-zinc-200 disabled:opacity-25"
            >
              <Icon name="chevron-right" className="h-3 w-3" />
            </button>
          </div>
        )}

        <div
          className="relative w-full overflow-hidden"
          style={{
            padding: "12px 15px",
            fontSize: 14,
            lineHeight: 1.72,
            wordBreak: "break-word",
            color: "rgba(228,228,231,1)",
            background: isUser
              ? "linear-gradient(150deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.04) 100%)"
              : "linear-gradient(150deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)",
            border: isError
              ? "1px solid rgba(220,38,38,0.35)"
              : isUser
                ? "1px solid rgba(255,255,255,0.09)"
                : "1px solid rgba(255,255,255,0.06)",
            borderRadius: isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
            boxShadow: isUser
              ? "0 1px 3px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.05)"
              : "0 1px 3px rgba(0,0,0,0.2)",
          }}
        >
          {!isUser && !isError && (
            <span
              className="absolute bottom-3 left-0 top-3 w-[2px] rounded-full"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(220,38,38,0.5), rgba(220,38,38,0.08))",
              }}
            />
          )}

          {isEditing ? (
            <div style={{ minWidth: 150 }}>
              <div className="grid">
                <div
                  aria-hidden
                  className="invisible col-start-1 row-start-1 whitespace-pre-wrap break-words text-[14px] leading-[1.72]"
                >
                  {editingText || " "}
                  {"\u00A0"}
                </div>
                <textarea
                  ref={editTextAreaRef}
                  value={editingText}
                  onChange={(event) => onSetEditingText(event.target.value)}
                  onKeyDown={handleKeyDown}
                  className="col-start-1 row-start-1 m-0 w-full resize-none border-0 bg-transparent p-0 text-[14px] leading-[1.72] text-zinc-100 outline-none"
                  rows={1}
                  spellCheck={false}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-white/[0.06] pt-2.5">
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-zinc-400 transition-colors hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onSaveEdit}
                  className="rounded-lg border border-crimson-500/40 bg-crimson-600 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-crimson-500"
                >
                  Save
                </button>
              </div>
            </div>
          ) : message.isThinking ? (
            showThinking &&
            message.thinkingProcess &&
            message.thinkingProcess.length > 0 ? (
              <ThinkingProcessDisplay steps={message.thinkingProcess} />
            ) : (
              <div className="flex items-center gap-1.5 py-0.5">
                {[0, 180, 360].map((delay) => (
                  <span
                    key={delay}
                    className="h-[5px] w-[5px] animate-bounce rounded-full bg-zinc-600"
                    style={{
                      animationDelay: `${delay}ms`,
                      animationDuration: "900ms",
                    }}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="text-[14px] leading-[1.72] text-zinc-200">
              <SimpleMarkdown text={message.content} world={world} />
              {isLastMessage && isLoading && message.role === "assistant" && (
                <span className="ml-0.5 inline-block h-[14px] w-[2px] animate-pulse rounded-full bg-zinc-400 align-middle" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default ChatMessage;
