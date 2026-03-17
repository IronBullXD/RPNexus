import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Settings, LLMProvider, Theme, ThinkingDepth, World } from "../types";
import { Icon } from "./Icon";
import { useSettingsStore } from "../store/stores/settingsStore";
import { useWorldStore } from "../store/stores/worldStore";
import { motion, AnimatePresence } from "framer-motion";
import ThemeEditorModal from "./ThemeEditorModal";
import { API_ENDPOINTS, DEFAULT_SYSTEM_PROMPT } from "../constants";

interface SettingsModalProps {
  onClose: () => void;
}

type SettingsSection =
  | "general"
  | "appearance"
  | "providers"
  | "prompts"
  | "thinking-engine";

const SECTION_ITEMS: Array<{
  id: SettingsSection;
  label: string;
  icon: string;
  subtitle: string;
}> = [
  {
    id: "general",
    label: "General",
    icon: "sliders",
    subtitle: "Model, world & generation defaults",
  },
  {
    id: "appearance",
    label: "Appearance",
    icon: "sparkles",
    subtitle: "Theme profiles & color identity",
  },
  {
    id: "thinking-engine",
    label: "Thinking Engine",
    icon: "brain",
    subtitle: "Reasoning controls & visibility",
  },
  {
    id: "providers",
    label: "Providers",
    icon: "send",
    subtitle: "API keys, models & connections",
  },
  {
    id: "prompts",
    label: "Prompts",
    icon: "edit",
    subtitle: "Global instruction templates",
  },
];

const PROVIDER_INFO: Record<
  LLMProvider,
  { description: string; keyLink?: string }
> = {
  [LLMProvider.GEMINI]: {
    description:
      "Gemini models with strong general-purpose and multimodal performance.",
  },
  [LLMProvider.OPENROUTER]: {
    description:
      "A unified gateway to many model families through one endpoint.",
    keyLink: "https://openrouter.ai/keys",
  },
  [LLMProvider.DEEPSEEK]: {
    description:
      "Fast and efficient for code-focused and high-volume chat workflows.",
    keyLink: "https://platform.deepseek.com/api_keys",
  },
  [LLMProvider.NANO_GPT]: {
    description:
      "OpenAI-compatible access to many frontier and open models from one platform.",
    keyLink: "https://nano-gpt.com/api",
  },
};

const TEMPERATURE_LIMITS = { min: 0.1, max: 1.5, step: 0.05 };
const CONTEXT_SIZE_LIMITS = { min: 256, max: 262144, step: 1024 };
const OUTPUT_TOKEN_LIMITS = { min: 64, max: 32768, step: 256 };
const THINKING_TIMEOUT_LIMITS = { min: 1000, max: 120000, step: 1000 };

const INPUT_CLASS =
  "w-full rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10";
const TEXTAREA_CLASS =
  "custom-scrollbar w-full rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-3 font-['DM_Mono'] text-xs leading-relaxed text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10";
const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500 mb-1.5";

const isProviderConfigured = (settings: Settings, provider: LLMProvider) => {
  const model = settings.models?.[provider]?.trim();
  if (!model) return false;
  if (provider === LLMProvider.GEMINI) return true;
  return Boolean(settings.apiKeys[provider]?.trim());
};

const clampInteger = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
};

const clampDecimal = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
};

function RailButton({
  icon,
  label,
  subtitle,
  isActive,
  onClick,
  meta,
}: {
  icon: string;
  label: string;
  subtitle: string;
  isActive: boolean;
  onClick: () => void;
  meta?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full overflow-hidden rounded-xl px-3 py-2.5 text-left transition-all duration-150 focus:outline-none ${
        isActive
          ? "bg-white/[0.07] text-white"
          : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
      }`}
      aria-pressed={isActive}
    >
      {isActive && (
        <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-crimson-400" />
      )}
      <div className="flex items-center gap-3 pl-2">
        <div
          className={`shrink-0 transition-colors ${
            isActive
              ? "text-crimson-400"
              : "text-zinc-500 group-hover:text-zinc-300"
          }`}
        >
          <Icon name={icon} className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-xs font-semibold tracking-wide">{label}</p>
            {meta && (
              <span className="ml-auto rounded-full bg-white/10 px-2 py-px text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-300">
                {meta}
              </span>
            )}
          </div>
          <p
            className={`mt-0.5 truncate text-[11px] transition-colors ${
              isActive
                ? "text-zinc-400"
                : "text-zinc-600 group-hover:text-zinc-500"
            }`}
          >
            {subtitle}
          </p>
        </div>
      </div>
    </button>
  );
}

const SettingsSectionPanel: React.FC<{
  title: string;
  description: string;
  icon: string;
  children: React.ReactNode;
}> = ({ title, description, icon, children }) => (
  <section>
    <header className="mb-5 flex items-start gap-3">
      <div className="mt-0.5 rounded-lg border border-white/[0.08] bg-white/[0.04] p-2 text-zinc-300">
        <Icon name={icon} className="h-4 w-4" />
      </div>
      <div>
        <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
        <p className="mt-0.5 text-xs text-zinc-500">{description}</p>
      </div>
    </header>
    <div className="space-y-5">{children}</div>
  </section>
);

const FormField: React.FC<{
  label: string;
  description?: string;
  htmlFor: string;
  children: React.ReactNode;
}> = ({ label, description, htmlFor, children }) => (
  <div className="space-y-1.5">
    <label htmlFor={htmlFor} className={LABEL_CLASS}>
      {label}
    </label>
    {description && (
      <p className="mb-2 text-[11px] leading-relaxed text-zinc-500">
        {description}
      </p>
    )}
    {children}
  </div>
);

const ProviderCard: React.FC<{
  provider: LLMProvider;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ provider, isSelected, onSelect }) => (
  <button
    type="button"
    onClick={onSelect}
    className={`relative rounded-xl border px-4 py-3 text-left text-xs font-semibold tracking-wide transition-all duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/30 ${
      isSelected
        ? "border-crimson-500/50 bg-crimson-950/30 text-white shadow-[0_0_0_1px_rgb(239_68_68_/_0.15)]"
        : "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/[0.14] hover:bg-white/[0.06] hover:text-zinc-200"
    }`}
  >
    {isSelected && (
      <span className="absolute right-3 top-1/2 -translate-y-1/2">
        <Icon name="checkmark" className="h-3.5 w-3.5 text-crimson-400" />
      </span>
    )}
    {provider}
  </button>
);

const ToggleField: React.FC<{
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}> = ({ id, label, description, checked, disabled = false, onChange }) => (
  <label
    htmlFor={id}
    className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-all duration-150 ${
      disabled
        ? "cursor-not-allowed border-white/[0.04] bg-white/[0.01] opacity-40"
        : checked
          ? "border-crimson-500/30 bg-crimson-950/20 hover:border-crimson-500/40"
          : "border-white/[0.07] bg-white/[0.03] hover:border-white/[0.12]"
    }`}
  >
    <div>
      <p className="text-xs font-semibold text-zinc-200">{label}</p>
      {description && (
        <p className="mt-0.5 text-[11px] text-zinc-500">{description}</p>
      )}
    </div>
    <div className="relative shrink-0">
      <input
        type="checkbox"
        id={id}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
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

const Divider = () => <div className="border-t border-white/[0.05]" />;

function GeneralSection({
  settings,
  setSettings,
  worlds,
}: {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  worlds: World[];
}) {
  return (
    <SettingsSectionPanel
      icon="sliders"
      title="General Defaults"
      description="Set the provider, world, and generation values new sessions will inherit."
    >
      <FormField
        label="Default Provider"
        htmlFor="provider-grid"
        description="New chats will start on this provider unless overridden."
      >
        <div id="provider-grid" className="grid grid-cols-2 gap-2">
          {Object.values(LLMProvider).map((provider) => (
            <ProviderCard
              key={provider}
              provider={provider}
              isSelected={settings.provider === provider}
              onSelect={() => setSettings((prev) => ({ ...prev, provider }))}
            />
          ))}
        </div>
      </FormField>

      <Divider />

      <FormField
        label="Default World"
        htmlFor="defaultWorld"
        description="Automatically attach a world context to new sessions."
      >
        <select
          id="defaultWorld"
          value={settings.worldId || ""}
          onChange={(e) =>
            setSettings((prev) => ({
              ...prev,
              worldId: e.target.value || null,
            }))
          }
          className={INPUT_CLASS}
        >
          <option value="">(No default world)</option>
          {worlds.map((world) => (
            <option key={world.id} value={world.id}>
              {world.name}
            </option>
          ))}
        </select>
      </FormField>

      <Divider />

      <div>
        <p className={LABEL_CLASS}>Generation Dial</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              Temperature
            </p>
            <p className="mb-3 text-[11px] text-zinc-600">
              Creativity &amp; variance
            </p>
            <input
              type="range"
              id="temperature"
              min={TEMPERATURE_LIMITS.min}
              max={TEMPERATURE_LIMITS.max}
              step={TEMPERATURE_LIMITS.step}
              value={settings.temperature}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  temperature: clampDecimal(
                    Number.parseFloat(e.target.value),
                    TEMPERATURE_LIMITS.min,
                    TEMPERATURE_LIMITS.max,
                  ),
                }))
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-crimson-500"
            />
            <div className="mt-2 flex justify-end">
              <span className="rounded-md border border-white/[0.08] bg-black/40 px-2 py-0.5 font-mono text-xs text-zinc-200">
                {settings.temperature.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <label
              htmlFor="contextSize"
              className="mb-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
            >
              Context Size
            </label>
            <p className="mb-3 text-[11px] text-zinc-600">
              Available input memory
            </p>
            <input
              type="number"
              id="contextSize"
              value={settings.contextSize}
              min={CONTEXT_SIZE_LIMITS.min}
              max={CONTEXT_SIZE_LIMITS.max}
              step={CONTEXT_SIZE_LIMITS.step}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                if (Number.isNaN(parsed)) return;
                setSettings((prev) => ({
                  ...prev,
                  contextSize: clampInteger(
                    parsed,
                    CONTEXT_SIZE_LIMITS.min,
                    CONTEXT_SIZE_LIMITS.max,
                  ),
                }));
              }}
              className={INPUT_CLASS}
            />
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <label
              htmlFor="maxOutputTokens"
              className="mb-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
            >
              Max Output
            </label>
            <p className="mb-3 text-[11px] text-zinc-600">
              Maximum completion length
            </p>
            <input
              type="number"
              id="maxOutputTokens"
              value={settings.maxOutputTokens}
              min={OUTPUT_TOKEN_LIMITS.min}
              max={OUTPUT_TOKEN_LIMITS.max}
              step={OUTPUT_TOKEN_LIMITS.step}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                if (Number.isNaN(parsed)) return;
                setSettings((prev) => ({
                  ...prev,
                  maxOutputTokens: clampInteger(
                    parsed,
                    OUTPUT_TOKEN_LIMITS.min,
                    OUTPUT_TOKEN_LIMITS.max,
                  ),
                }));
              }}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>
    </SettingsSectionPanel>
  );
}

function AppearanceSection() {
  const { themes, activeThemeId, setActiveTheme, deleteTheme } =
    useSettingsStore();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<Theme | null>(null);

  const handleEdit = (theme: Theme) => {
    setEditingTheme(theme);
    setIsEditorOpen(true);
  };

  const handleCreate = () => {
    setEditingTheme(null);
    setIsEditorOpen(true);
  };

  return (
    <>
      <SettingsSectionPanel
        icon="sparkles"
        title="Theme Studio"
        description="Manage your visual language. Switch instantly between profiles or build a custom one."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => (
            <div
              key={theme.id}
              className={`group relative cursor-pointer overflow-hidden rounded-xl border p-4 transition-all duration-150 ${
                activeThemeId === theme.id
                  ? "border-white/20 bg-white/[0.06]"
                  : "border-white/[0.07] bg-white/[0.02] hover:border-white/[0.14]"
              }`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveTheme(theme.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveTheme(theme.id);
                }
              }}
              aria-pressed={activeThemeId === theme.id}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-semibold text-zinc-200">
                  {theme.name}
                </h4>
                {activeThemeId === theme.id && (
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                    Active
                  </span>
                )}
              </div>
              <div className="mt-3 flex gap-1.5">
                {[
                  theme.config.primary,
                  theme.config.secondary,
                  theme.config.neutral,
                  theme.config.text,
                ].map((color, i) => (
                  <div
                    key={i}
                    className="h-8 flex-1 rounded-md"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              {!theme.isImmutable && (
                <div className="mt-3 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(theme);
                    }}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                    aria-label={`Edit theme ${theme.name}`}
                  >
                    <Icon name="edit" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteTheme(theme.id);
                    }}
                    className="rounded-lg border border-red-500/20 bg-red-500/10 p-1.5 text-red-400 transition-colors hover:bg-red-500/20"
                    aria-label={`Delete theme ${theme.name}`}
                  >
                    <Icon name="delete" className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={handleCreate}
            className="group flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-transparent p-6 text-center transition-all duration-150 hover:border-white/20 hover:bg-white/[0.03]"
          >
            <Icon
              name="add"
              className="mx-auto h-6 w-6 text-zinc-500 transition-colors group-hover:text-zinc-300"
            />
            <p className="mt-2 text-xs font-semibold text-zinc-400 group-hover:text-zinc-200">
              Create Theme
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-600">
              Build a custom color profile.
            </p>
          </button>
        </div>
      </SettingsSectionPanel>

      <AnimatePresence>
        {isEditorOpen && (
          <ThemeEditorModal
            theme={editingTheme}
            onClose={() => setIsEditorOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

interface ProviderConfigProps {
  provider: LLMProvider;
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}

const ProviderConfig: React.FC<ProviderConfigProps> = ({
  provider,
  settings,
  setSettings,
}) => {
  const [testStatus, setTestStatus] = useState<
    "idle" | "testing" | "success" | "error"
  >("idle");
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const isGemini = provider === LLMProvider.GEMINI;
  const configured = isProviderConfigured(settings, provider);
  const info = PROVIDER_INFO[provider];

  const handleTestKey = async () => {
    setTestStatus("testing");
    setTestMessage(null);
    const apiKey = settings.apiKeys[provider];
    const model = settings.models?.[provider];
    const endpoint = API_ENDPOINTS[provider as keyof typeof API_ENDPOINTS];

    if (!apiKey?.trim()) {
      setTestStatus("error");
      setTestMessage("An API key is required to run a test.");
      return;
    }
    if (!model?.trim()) {
      setTestStatus("error");
      setTestMessage("A model name is required to run a test.");
      return;
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "test" }],
          max_tokens: 1,
          stream: false,
        }),
      });
      if (response.ok) {
        setTestStatus("success");
        setTestMessage("Connection successful.");
      } else {
        const errorData = await response.json().catch(() => ({
          error: {
            message: `Request failed with status: ${response.statusText} (${response.status})`,
          },
        }));
        setTestStatus("error");
        setTestMessage(
          errorData.error?.message ||
            `Invalid key or model name. (Status: ${response.status})`,
        );
      }
    } catch (err) {
      setTestStatus("error");
      setTestMessage(
        "Network error or invalid endpoint. Check console for details.",
      );
      console.error("API Key Test Error:", err);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-xl border transition-colors duration-150 ${
        configured
          ? "border-emerald-500/25 bg-emerald-950/10"
          : "border-white/[0.07] bg-white/[0.02]"
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex items-center gap-3">
          <div
            className={`h-1.5 w-1.5 rounded-full ${
              configured ? "bg-emerald-400" : "bg-zinc-600"
            }`}
          />
          <div>
            <p className="text-xs font-semibold text-zinc-200">{provider}</p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              {info.description}
            </p>
          </div>
        </div>
        <Icon
          name="chevron-down"
          className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-white/[0.05] px-4 pb-4 pt-3.5">
              {!isGemini && (
                <FormField label="API Key" htmlFor={`${provider}-key`}>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      id={`${provider}-key`}
                      value={settings.apiKeys[provider]}
                      onChange={(e) => {
                        setSettings((prev) => ({
                          ...prev,
                          apiKeys: {
                            ...prev.apiKeys,
                            [provider]: e.target.value,
                          },
                        }));
                        setTestStatus("idle");
                        setTestMessage(null);
                      }}
                      className={INPUT_CLASS}
                      placeholder="Enter your API key"
                    />
                    <button
                      type="button"
                      onClick={handleTestKey}
                      disabled={
                        !settings.apiKeys[provider] ||
                        !settings.models?.[provider] ||
                        testStatus === "testing"
                      }
                      className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                        testStatus === "success"
                          ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                          : testStatus === "error"
                            ? "border-red-500/40 bg-red-950/30 text-red-300"
                            : "border-white/[0.08] bg-white/[0.04] text-zinc-300 hover:border-white/20"
                      }`}
                    >
                      {testStatus === "testing" ? (
                        <Icon
                          name="redo"
                          className="h-3.5 w-3.5 animate-spin"
                        />
                      ) : (
                        <Icon name="zap" className="h-3.5 w-3.5" />
                      )}
                      {testStatus === "testing" ? "Testing..." : "Test Key"}
                    </button>
                  </div>
                  {testMessage && (
                    <p
                      className={`mt-1.5 text-[11px] ${
                        testStatus === "success"
                          ? "text-emerald-400"
                          : "text-red-400"
                      }`}
                    >
                      {testMessage}
                    </p>
                  )}
                  {info.keyLink && (
                    <a
                      href={info.keyLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-[11px] text-crimson-400 transition-colors hover:text-crimson-300"
                    >
                      Get API key -&gt;
                    </a>
                  )}
                </FormField>
              )}
              <FormField label="Model Name" htmlFor={`${provider}-model`}>
                <input
                  type="text"
                  id={`${provider}-model`}
                  value={settings.models?.[provider] || ""}
                  onChange={(e) => {
                    setSettings((prev) => ({
                      ...prev,
                      models: { ...prev.models, [provider]: e.target.value },
                    }));
                    setTestStatus("idle");
                    setTestMessage(null);
                  }}
                  className={INPUT_CLASS}
                  placeholder={
                    isGemini
                      ? "e.g., gemini-2.5-flash"
                      : provider === LLMProvider.NANO_GPT
                        ? "e.g., openai/gpt-5.2"
                        : "e.g., gryphe/mythomax-l2-13b"
                  }
                  required
                />
              </FormField>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

function ProvidersSection({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}) {
  return (
    <SettingsSectionPanel
      icon="send"
      title="Provider Matrix"
      description="Configure credentials and model IDs for each backend. Run direct checks before saving."
    >
      <div className="space-y-2">
        {Object.values(LLMProvider).map((provider) => (
          <ProviderConfig
            key={provider}
            provider={provider}
            settings={settings}
            setSettings={setSettings}
          />
        ))}
      </div>
    </SettingsSectionPanel>
  );
}

function PromptsSection({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}) {
  const [activeBlock, setActiveBlock] = useState<"system" | "prefill">(
    "system",
  );
  const systemPromptChars = settings.systemPrompt.length;
  const prefillChars = settings.responsePrefill.length;
  const systemPromptTokens = Math.ceil(systemPromptChars / 4);
  const prefillTokens = Math.ceil(prefillChars / 4);
  const hasPrefill = Boolean(settings.responsePrefill.trim());
  const hasDefaultSystemPrompt =
    settings.systemPrompt === DEFAULT_SYSTEM_PROMPT;
  const activeIsSystem = activeBlock === "system";
  const activeValue = activeIsSystem
    ? settings.systemPrompt
    : settings.responsePrefill;
  const activeTokens = activeIsSystem ? systemPromptTokens : prefillTokens;
  const activeTitle = activeIsSystem
    ? "Global System Prompt"
    : "Global Response Prefill";
  const activeDescription = activeIsSystem
    ? "Primary instruction block for behavior and writing style."
    : "Optional fixed opening text injected before each assistant reply.";
  const activePlaceholder = activeIsSystem
    ? "Define global behavior and constraints..."
    : 'Example: "Understood. Continuing in character..."';

  const updateActiveValue = (value: string) => {
    if (activeIsSystem) {
      setSettings((prev) => ({ ...prev, systemPrompt: value }));
    } else {
      setSettings((prev) => ({ ...prev, responsePrefill: value }));
    }
  };

  const resetSystemPrompt = () =>
    setSettings((prev) => ({ ...prev, systemPrompt: DEFAULT_SYSTEM_PROMPT }));
  const clearPrefill = () =>
    setSettings((prev) => ({ ...prev, responsePrefill: "" }));

  return (
    <SettingsSectionPanel
      icon="edit"
      title="Global Prompting"
      description="These templates are injected into every generation request unless overridden per session."
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-white/[0.07] bg-black/30 p-1">
          <button
            type="button"
            onClick={() => setActiveBlock("system")}
            className={`rounded-lg px-3.5 py-2 text-left transition-all duration-150 ${
              activeIsSystem
                ? "bg-white/[0.08] text-zinc-100"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em]">
              System
            </span>
            <span className="mt-0.5 block font-mono text-[10px] text-zinc-500">
              ~{systemPromptTokens.toLocaleString()} tok
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveBlock("prefill")}
            className={`rounded-lg px-3.5 py-2 text-left transition-all duration-150 ${
              !activeIsSystem
                ? "bg-white/[0.08] text-zinc-100"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em]">
              Prefill
            </span>
            <span className="mt-0.5 block font-mono text-[10px] text-zinc-500">
              ~{prefillTokens.toLocaleString()} tok
            </span>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="rounded-lg border border-white/[0.07] bg-black/30 px-3 py-1.5 font-mono text-[11px] text-zinc-400">
            ~{activeTokens.toLocaleString()} tokens
          </span>
          <button
            type="button"
            onClick={activeIsSystem ? resetSystemPrompt : clearPrefill}
            disabled={activeIsSystem ? hasDefaultSystemPrompt : !hasPrefill}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {activeIsSystem ? "Restore Default" : "Clear"}
          </button>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-zinc-300">{activeTitle}</p>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          {activeDescription}
        </p>
      </div>

      <textarea
        id={activeIsSystem ? "systemPrompt" : "responsePrefill"}
        value={activeValue}
        onChange={(e) => updateActiveValue(e.target.value)}
        rows={14}
        placeholder={activePlaceholder}
        className={`${TEXTAREA_CLASS} min-h-[380px] text-sm leading-7`}
      />
    </SettingsSectionPanel>
  );
}

function ThinkingEngineSection({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}) {
  const disabled = !settings.thinkingEnabled;

  return (
    <SettingsSectionPanel
      icon="brain"
      title="Thinking Engine"
      description="Control pre-response planning intensity and whether internal reasoning is visible."
    >
      <div className="space-y-2">
        <ToggleField
          id="thinkingEnabled"
          label="Enable Thinking Engine"
          description="Lets the model spend extra reasoning tokens before responding."
          checked={settings.thinkingEnabled}
          onChange={(checked) =>
            setSettings((prev) => ({ ...prev, thinkingEnabled: checked }))
          }
        />
        <ToggleField
          id="showThinking"
          label="Show Thinking Process"
          description="Reveal the planning trace when available."
          checked={settings.showThinking}
          disabled={disabled}
          onChange={(checked) =>
            setSettings((prev) => ({ ...prev, showThinking: checked }))
          }
        />
      </div>

      <Divider />

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Thinking Depth" htmlFor="thinkingDepth">
          <select
            id="thinkingDepth"
            value={settings.thinkingDepth}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                thinkingDepth: e.target.value as ThinkingDepth,
              }))
            }
            disabled={disabled}
            className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {Object.values(ThinkingDepth).map((depth) => (
              <option key={depth} value={depth}>
                {depth}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Thinking Timeout (ms)" htmlFor="thinkingTimeout">
          <input
            type="number"
            id="thinkingTimeout"
            step={THINKING_TIMEOUT_LIMITS.step}
            min={THINKING_TIMEOUT_LIMITS.min}
            max={THINKING_TIMEOUT_LIMITS.max}
            value={settings.thinkingTimeout}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              if (Number.isNaN(parsed)) return;
              setSettings((prev) => ({
                ...prev,
                thinkingTimeout: clampInteger(
                  parsed,
                  THINKING_TIMEOUT_LIMITS.min,
                  THINKING_TIMEOUT_LIMITS.max,
                ),
              }));
            }}
            disabled={disabled}
            className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
          />
        </FormField>
      </div>
    </SettingsSectionPanel>
  );
}

function SettingsModal({ onClose }: SettingsModalProps) {
  const { settings: currentSettings, saveSettings } = useSettingsStore();
  const worlds = useWorldStore((state) => state.worlds);
  const [settings, setSettings] = useState<Settings>(currentSettings);
  const [activeSection, setActiveSection] =
    useState<SettingsSection>("general");

  useEffect(() => {
    setSettings(currentSettings);
  }, [currentSettings]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(currentSettings),
    [settings, currentSettings],
  );

  const handleRequestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      const confirmed = window.confirm(
        "You have unsaved changes. Discard them and close settings?",
      );
      if (!confirmed) return;
    }
    onClose();
  }, [hasUnsavedChanges, onClose]);

  const handleSave = useCallback(
    (e?: React.FormEvent<HTMLFormElement>) => {
      e?.preventDefault();
      if (!hasUnsavedChanges) return;
      saveSettings(settings);
      onClose();
    },
    [hasUnsavedChanges, onClose, saveSettings, settings],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleRequestClose();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleRequestClose, handleSave]);

  const renderSection = () => {
    switch (activeSection) {
      case "general":
        return (
          <GeneralSection
            settings={settings}
            setSettings={setSettings}
            worlds={worlds}
          />
        );
      case "appearance":
        return <AppearanceSection />;
      case "providers":
        return <ProvidersSection settings={settings} setSettings={setSettings} />;
      case "prompts":
        return <PromptsSection settings={settings} setSettings={setSettings} />;
      case "thinking-engine":
        return (
          <ThinkingEngineSection
            settings={settings}
            setSettings={setSettings}
          />
        );
      default:
        return null;
    }
  };

  const modalHeightClass =
    activeSection === "prompts"
      ? "h-[94vh] lg:h-[min(94vh,860px)]"
      : activeSection === "providers"
        ? "h-[94vh] lg:h-[min(90vh,780px)]"
        : "h-[94vh] lg:h-[min(84vh,680px)]";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-3 py-4 backdrop-blur-sm"
      onClick={handleRequestClose}
    >
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.985 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className={`relative flex ${modalHeightClass} w-[min(1060px,98vw)] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] text-zinc-100 shadow-[0_40px_100px_rgb(0_0_0_/_0.8)] transition-[height] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.05] p-2 text-zinc-300">
              <Icon name="settings" className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-sm font-semibold tracking-wide text-zinc-100"
              >
                Nexus Command Deck
              </h2>
              <p className="text-[11px] text-zinc-500">
                Runtime defaults, provider wiring, and prompt controls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close settings"
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={handleSave}
          className="relative flex min-h-0 flex-1 flex-col"
        >
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <aside className="w-full shrink-0 border-b border-white/[0.06] bg-black/20 px-2.5 py-2.5 lg:w-[220px] lg:border-b-0 lg:border-r lg:py-3">
              <nav
                className="grid gap-0.5 sm:grid-cols-2 lg:grid-cols-1"
                aria-label="Settings sections"
              >
                {SECTION_ITEMS.map((section) => (
                  <RailButton
                    key={section.id}
                    icon={section.icon}
                    label={section.label}
                    subtitle={section.subtitle}
                    isActive={activeSection === section.id}
                    onClick={() => setActiveSection(section.id)}
                  />
                ))}
              </nav>
            </aside>

            <main className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-5 lg:p-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  className="mx-auto w-full max-w-[720px]"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                >
                  {renderSection()}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.06] bg-black/20 px-5 py-3">
            <p className="text-[11px] text-zinc-600">
              {hasUnsavedChanges ? (
                <span className="text-amber-500/80">Unsaved changes</span>
              ) : (
                "No pending changes"
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettings(currentSettings)}
                disabled={!hasUnsavedChanges}
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={handleRequestClose}
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!hasUnsavedChanges}
                className="rounded-lg border border-crimson-500/50 bg-crimson-600 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-crimson-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Save Settings
              </button>
            </div>
          </footer>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default SettingsModal;
