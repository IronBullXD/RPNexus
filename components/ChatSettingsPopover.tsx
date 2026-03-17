import React, { useEffect, useRef, useState } from "react";
import { Settings, World } from "../types";
import { Icon } from "./Icon";
import { Tooltip } from "./Tooltip";

interface ChatSettingsPopoverProps {
  settings: Pick<
    Settings,
    "worldId" | "temperature" | "contextSize" | "maxOutputTokens"
  > & {
    memoryEnabled: boolean;
  };
  worlds: World[];
  onSetWorld: (worldId: string | null) => void;
  onSetTemperature: (temperature: number) => void;
  onSetContextSize: (size: number) => void;
  onSetMaxOutputTokens: (tokens: number) => void;
  onSetMemoryEnabled: (enabled: boolean) => void;
}

const CONTEXT_SIZE_LIMITS = { min: 256, max: 262144 };
const OUTPUT_TOKEN_LIMITS = { min: 64, max: 32768 };
const TEMPERATURE_LIMITS = { min: 0.1, max: 1.5, step: 0.05 };

const clampInteger = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
};

const INPUT_CLASS =
  "w-full rounded-lg border border-white/[0.08] bg-black/40 px-3 py-2 text-xs text-zinc-100 outline-none transition-all placeholder:text-zinc-600 focus:border-white/20 focus:ring-1 focus:ring-white/10";
const LABEL_CLASS =
  "mb-0.5 block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-600";

const Section: React.FC<{
  label: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, hint, children }) => (
  <div className="space-y-2">
    <div>
      <p className={LABEL_CLASS}>{label}</p>
      {hint && (
        <p className="text-[11px] leading-relaxed text-zinc-600">{hint}</p>
      )}
    </div>
    {children}
  </div>
);

const ToggleRow: React.FC<{
  id: string;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ id, label, hint, checked, onChange }) => (
  <label
    htmlFor={id}
    className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-3.5 py-3 transition-all duration-150 ${
      checked
        ? "border-crimson-500/30 bg-crimson-950/20"
        : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.12]"
    }`}
  >
    <div>
      <p className="text-xs font-semibold text-zinc-200">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-zinc-600">{hint}</p>}
    </div>
    <div className="relative shrink-0">
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <div
        className={`h-5 w-9 rounded-full border transition-colors duration-200 ${
          checked
            ? "border-crimson-500/60 bg-crimson-500"
            : "border-white/10 bg-white/10"
        }`}
      />
      <div
        className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-4" : ""
        }`}
      />
    </div>
  </label>
);

const ChatSettingsPopover: React.FC<ChatSettingsPopoverProps> = ({
  settings,
  worlds,
  onSetWorld,
  onSetTemperature,
  onSetContextSize,
  onSetMaxOutputTokens,
  onSetMemoryEnabled,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const tempFill =
    ((settings.temperature - TEMPERATURE_LIMITS.min) /
      (TEMPERATURE_LIMITS.max - TEMPERATURE_LIMITS.min)) *
    100;

  const activeWorldName = worlds.find(
    (world) => world.id === settings.worldId,
  )?.name;

  return (
    <div
      className={`relative inline-flex ${isOpen ? "z-50" : "z-10"}`}
      ref={popoverRef}
    >
      <Tooltip
        content="Chat Settings"
        position="bottom"
        align="right"
        disabled={isOpen}
      >
        <button
          type="button"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-expanded={isOpen}
          aria-controls="chat-settings-popover"
          aria-label="Chat Settings"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all focus:outline-none ${
            isOpen
              ? "bg-white/[0.08] text-zinc-200"
              : "text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-300"
          }`}
        >
          <Icon name="sliders" className="h-[15px] w-[15px]" />
        </button>
      </Tooltip>

      {isOpen && (
        <div
          id="chat-settings-popover"
          role="group"
          className="absolute right-0 top-full z-50 mt-2 w-[300px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#161616] shadow-[0_20px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl"
          style={{ maxHeight: "calc(100vh - 5.5rem)" }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-4 py-3.5">
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.05] p-1.5 text-zinc-400">
              <Icon name="sliders" className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-200">
                Chat Settings
              </p>
              <p className="text-[10px] text-zinc-600">Session overrides</p>
            </div>
          </div>

          <div
            className="custom-scrollbar space-y-5 overflow-y-auto px-4 py-4"
            style={{ maxHeight: "calc(100vh - 10rem)" }}
          >
            <Section
              label="World Lore"
              hint="Attach a worldbook for lore & consistency."
            >
              <div className="relative">
                <select
                  value={settings.worldId || ""}
                  onChange={(event) => onSetWorld(event.target.value || null)}
                  className={`${INPUT_CLASS} cursor-pointer appearance-none pr-8`}
                >
                  <option value="">No world attached</option>
                  {worlds.map((world) => (
                    <option key={world.id} value={world.id}>
                      {world.name}
                    </option>
                  ))}
                </select>
                <Icon
                  name="chevron-down"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600"
                />
              </div>
              {activeWorldName && (
                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-950/20 px-2.5 py-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="text-[11px] font-semibold text-emerald-300">
                    {activeWorldName} active
                  </span>
                </div>
              )}
            </Section>

            <div className="border-t border-white/[0.05]" />

            <Section
              label="Temperature"
              hint="Lower = focused. Higher = creative."
            >
              <div className="space-y-2">
                <div className="relative flex h-5 items-center">
                  <div className="absolute h-1.5 w-full rounded-full bg-white/[0.07]" />
                  <div
                    className="absolute h-1.5 rounded-full bg-crimson-500 transition-all"
                    style={{ width: `${tempFill}%` }}
                  />
                  <input
                    type="range"
                    id="temperature"
                    min={TEMPERATURE_LIMITS.min}
                    max={TEMPERATURE_LIMITS.max}
                    step={TEMPERATURE_LIMITS.step}
                    value={settings.temperature}
                    onChange={(event) =>
                      onSetTemperature(parseFloat(event.target.value))
                    }
                    className="relative h-1.5 w-full cursor-pointer appearance-none bg-transparent accent-crimson-500"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-zinc-700">
                    0.1
                  </span>
                  <span className="rounded-md border border-white/[0.08] bg-black/40 px-2.5 py-0.5 font-mono text-xs text-zinc-200">
                    {settings.temperature.toFixed(2)}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-700">
                    1.5
                  </span>
                </div>
              </div>
            </Section>

            <div className="border-t border-white/[0.05]" />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className={LABEL_CLASS}>Context</p>
                <p className="mb-2 text-[11px] text-zinc-600">Input memory</p>
                <input
                  type="number"
                  id="contextSize"
                  min={CONTEXT_SIZE_LIMITS.min}
                  max={CONTEXT_SIZE_LIMITS.max}
                  step={1024}
                  value={settings.contextSize}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    if (Number.isNaN(parsed)) return;
                    onSetContextSize(
                      clampInteger(
                        parsed,
                        CONTEXT_SIZE_LIMITS.min,
                        CONTEXT_SIZE_LIMITS.max,
                      ),
                    );
                  }}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <p className={LABEL_CLASS}>Max Output</p>
                <p className="mb-2 text-[11px] text-zinc-600">
                  Response length
                </p>
                <input
                  type="number"
                  id="maxOutputTokens"
                  min={OUTPUT_TOKEN_LIMITS.min}
                  max={OUTPUT_TOKEN_LIMITS.max}
                  step={256}
                  value={settings.maxOutputTokens}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    if (Number.isNaN(parsed)) return;
                    onSetMaxOutputTokens(
                      clampInteger(
                        parsed,
                        OUTPUT_TOKEN_LIMITS.min,
                        OUTPUT_TOKEN_LIMITS.max,
                      ),
                    );
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="border-t border-white/[0.05]" />

            <ToggleRow
              id="memoryEnabled"
              label="Auto-Summarization"
              hint="Compress old messages to save context."
              checked={settings.memoryEnabled}
              onChange={onSetMemoryEnabled}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatSettingsPopover;
