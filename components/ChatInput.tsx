import React, { useCallback, useEffect, useRef } from "react";
import { Icon } from "./Icon";

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  handleAction: () => void;
  isLoading: boolean;
  error: string | null;
  stopGeneration: () => void;
  characterName: string;
  canSubmit: boolean;
  canContinue: boolean;
  canRegenerate: boolean;
}

const ChatInput: React.FC<ChatInputProps> = ({
  input,
  setInput,
  handleAction,
  isLoading,
  error,
  stopGeneration,
  characterName,
  canSubmit,
  canContinue,
  canRegenerate,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      const maxHeight = 160;
      textareaRef.current.style.height = "auto";
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.max(
        24,
        Math.min(scrollHeight, maxHeight),
      )}px`;
      textareaRef.current.style.overflowY =
        scrollHeight > maxHeight ? "auto" : "hidden";
    }
  }, [input]);

  const handleFormSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      handleAction();
    },
    [handleAction],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleAction();
      }
    },
    [handleAction],
  );

  const buttonLabel = canSubmit
    ? "Send"
    : canContinue
      ? "Continue"
      : canRegenerate
        ? "Regenerate"
        : "Send";
  const buttonIcon = canSubmit
    ? "send"
    : canContinue
      ? "ellipsis-horizontal"
      : canRegenerate
        ? "redo"
        : "send";
  const canDoAction = canSubmit || canContinue || canRegenerate;

  return (
    <div className="shrink-0 border-t border-white/[0.05] bg-[#0e0e0e]/80 px-4 pb-5 pt-3 backdrop-blur-xl">
      <div className="mx-auto w-full max-w-[760px]">
        {error && (
          <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-crimson-500/25 bg-crimson-950/30 px-3.5 py-2.5">
            <Icon
              name="alert-triangle"
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-crimson-400"
            />
            <p className="text-[12px] leading-relaxed text-crimson-300">
              {error}
            </p>
          </div>
        )}

        {!canSubmit && (canContinue || canRegenerate) && !isLoading && (
          <div className="mb-2 flex justify-center">
            <button
              type="button"
              onClick={handleAction}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-semibold text-zinc-400 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-zinc-200"
            >
              <Icon
                name={canContinue ? "ellipsis-horizontal" : "redo"}
                className="h-3 w-3"
              />
              {canContinue ? "Continue response" : "Regenerate response"}
            </button>
          </div>
        )}

        <form onSubmit={handleFormSubmit}>
          <div
            className={`flex min-h-[52px] items-end gap-2.5 rounded-2xl border px-4 py-3 transition-all duration-150 ${
              isLoading
                ? "border-white/[0.07] bg-white/[0.03]"
                : "border-white/[0.08] bg-white/[0.04] focus-within:border-white/[0.15] focus-within:bg-white/[0.05]"
            }`}
          >
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${characterName}...`}
              className="custom-scrollbar max-h-40 min-h-6 flex-1 resize-none bg-transparent text-[14px] leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-600"
              rows={1}
              spellCheck={false}
              disabled={isLoading}
            />

            {isLoading ? (
              <button
                type="button"
                onClick={stopGeneration}
                className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-crimson-500/50 bg-crimson-600 text-white transition-colors hover:bg-crimson-500"
                aria-label="Stop generation"
              >
                <Icon name="stop" className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canDoAction}
                aria-label={buttonLabel}
                className={`mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all ${
                  canDoAction
                    ? "border-crimson-500/50 bg-crimson-600 text-white shadow-[0_0_16px_rgb(220_38_38_/_0.3)] hover:bg-crimson-500"
                    : "cursor-not-allowed border-white/[0.06] bg-white/[0.04] text-zinc-600"
                }`}
              >
                <Icon name={buttonIcon} className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>

        <div className="mt-2 flex items-center justify-between px-0.5">
          <span
            className="text-[10px] tracking-wide text-zinc-700"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            Enter send | Shift+Enter newline
          </span>
          <span
            className="flex items-center gap-1.5 text-[10px] text-zinc-700"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <span className="h-[5px] w-[5px] rounded-full bg-emerald-400 shadow-[0_0_6px_rgb(52_211_153_/_0.6)]" />
            {characterName}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;
