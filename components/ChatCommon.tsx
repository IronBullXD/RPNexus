import React from "react";
import { Message } from "../types";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";

export const DateSeparator: React.FC<{ timestamp: number }> = ({
  timestamp,
}) => {
  const date = new Date(timestamp);
  const formattedDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
  }).format(date);

  return (
    <div className="my-6 flex items-center gap-3 px-1">
      <div className="h-px flex-1 bg-white/[0.05]" />
      <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
        {formattedDate}
      </span>
      <div className="h-px flex-1 bg-white/[0.05]" />
    </div>
  );
};

export const SystemMessage: React.FC<{ message: Message }> = ({ message }) => (
  <div className="my-3 flex items-start gap-2.5 rounded-xl border border-sky-500/15 bg-sky-950/20 p-3">
    <Icon name="brain" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
    <p className="text-[12px] leading-relaxed text-sky-300/80">
      {message.content}
    </p>
  </div>
);

export const ActionButton: React.FC<{
  icon: string;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}> = ({ icon, label, onClick, disabled, className = "" }) => (
  <Tooltip content={label} position="top">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200 ${className}`}
      aria-label={label}
    >
      <Icon name={icon} className="h-3.5 w-3.5" />
    </button>
  </Tooltip>
);
