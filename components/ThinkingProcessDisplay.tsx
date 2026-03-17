import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ThinkingStep } from "../types";
import { Icon } from "./Icon";

interface ThinkingProcessDisplayProps {
  steps: ThinkingStep[];
}

const ThinkingProcessDisplay: React.FC<ThinkingProcessDisplayProps> = ({
  steps,
}) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  // Automatically expand the latest step when it arrives, if the user hasn't manually interacted
  useEffect(() => {
    if (steps.length > 0) {
      setExpandedIndex(steps.length - 1);
    }
  }, [steps.length]);

  return (
    <div className="my-2 border-l-2 border-purple-500/30 pl-4 py-2">
      <div className="flex items-center gap-2 mb-3 text-sm text-purple-300 font-semibold uppercase tracking-wider">
        <Icon name="brain" className="w-4 h-4 animate-pulse" />
        <span>Thinking Process</span>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isExpanded = expandedIndex === index;

          return (
            <div key={index} className="relative group">
              {/* Timeline dot */}
              <div
                className={`absolute -left-[21px] top-2 w-2.5 h-2.5 rounded-full border-2 border-slate-900 transition-colors duration-300 ${isLast ? "bg-purple-500 animate-pulse" : "bg-slate-600"}`}
              ></div>

              <div className="bg-slate-800/40 rounded-md overflow-hidden border border-slate-700/50 hover:border-purple-500/30 transition-colors">
                <button
                  onClick={() => setExpandedIndex(isExpanded ? null : index)}
                  className="w-full px-3 py-2 text-left flex justify-between items-center hover:bg-slate-700/30 transition-colors"
                >
                  <span
                    className={`text-xs font-bold uppercase tracking-wide ${isLast ? "text-purple-200" : "text-slate-400"}`}
                  >
                    {step.title}
                  </span>
                  <Icon
                    name="chevron-down"
                    className={`w-3 h-3 text-slate-500 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-3 pb-3 text-sm text-slate-300 whitespace-pre-wrap font-mono leading-relaxed text-xs border-t border-slate-700/30 pt-2">
                        {step.content}
                        {isLast && (
                          <span className="inline-block w-1.5 h-3 ml-1 bg-purple-400 animate-pulse align-middle"></span>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ThinkingProcessDisplay;
