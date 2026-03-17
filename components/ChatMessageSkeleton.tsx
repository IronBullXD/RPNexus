import React from "react";

const ChatMessageSkeleton: React.FC = () => (
  <div className="mb-4 flex items-start gap-3 px-1">
    <div className="mt-1 h-9 w-7 shrink-0 animate-pulse rounded-[7px] bg-white/[0.06]" />

    <div className="flex flex-col gap-2 pt-5">
      <div
        className="flex items-end gap-2.5 rounded-[4px_16px_16px_16px] border border-white/[0.05] bg-white/[0.02] px-4 py-3.5 shadow-sm"
        style={{ minWidth: 220, maxWidth: 380 }}
      >
        <div className="flex flex-1 flex-col gap-2">
          <div
            className="h-3 animate-pulse rounded-full bg-white/[0.07]"
            style={{ width: "75%" }}
          />
          <div
            className="h-3 animate-pulse rounded-full bg-white/[0.07]"
            style={{ width: "100%", animationDelay: "150ms" }}
          />
          <div
            className="h-3 animate-pulse rounded-full bg-white/[0.07]"
            style={{ width: "60%", animationDelay: "300ms" }}
          />
        </div>
      </div>

      <div className="ml-1 flex items-center gap-1">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-700"
            style={{ animationDelay: `${delay}ms`, animationDuration: "900ms" }}
          />
        ))}
      </div>
    </div>
  </div>
);

export default ChatMessageSkeleton;
