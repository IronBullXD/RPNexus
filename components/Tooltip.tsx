import React from "react";

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  position?: "top" | "bottom";
  align?: "left" | "center" | "right";
  className?: string;
  onShow?: () => void;
  disabled?: boolean;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = "top",
  align = "center",
  className = "",
  onShow,
  disabled = false,
}) => {
  const positionClasses = {
    top: {
      left: "bottom-full left-0 mb-2",
      center: "bottom-full left-1/2 -translate-x-1/2 mb-2",
      right: "bottom-full right-0 mb-2",
    },
    bottom: {
      left: "top-full left-0 mt-2",
      center: "top-full left-1/2 -translate-x-1/2 mt-2",
      right: "top-full right-0 mt-2",
    },
  };

  const arrowClasses = {
    top: {
      left: "top-full left-3 border-x-transparent border-t-slate-800",
      center:
        "top-full left-1/2 -translate-x-1/2 border-x-transparent border-t-slate-800",
      right: "top-full right-3 border-x-transparent border-t-slate-800",
    },
    bottom: {
      left: "bottom-full left-3 border-x-transparent border-b-slate-800",
      center:
        "bottom-full left-1/2 -translate-x-1/2 border-x-transparent border-b-slate-800",
      right: "bottom-full right-3 border-x-transparent border-b-slate-800",
    },
  };

  const animationClasses = {
    top: "origin-bottom translate-y-1",
    bottom: "origin-top -translate-y-1",
  };

  if (!content || disabled) return children;

  return (
    <div className="relative inline-flex group/tooltip" onMouseEnter={onShow}>
      {children}
      <div
        role="tooltip"
        className={`absolute z-50 px-2.5 py-1.5 text-xs font-semibold text-slate-100 bg-slate-800 border border-slate-700/50 rounded-md shadow-lg whitespace-nowrap 
                   transition-all duration-150 pointer-events-none opacity-0 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100
                   ${animationClasses[position]}
                   group-hover/tooltip:translate-y-0 group-focus-within/tooltip:translate-y-0
                   ${positionClasses[position][align]} ${className}`}
      >
        {content}
        <div
          className={`absolute w-0 h-0 border-4 ${arrowClasses[position][align]}`}
        ></div>
      </div>
    </div>
  );
};
