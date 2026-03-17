import React, { useState, useEffect, useRef, useCallback } from "react";
import { Character, StructuredPersona } from "../types";
import { Icon } from "./Icon";
import { useCharacterStore } from "../store/stores/characterStore";
import { motion, AnimatePresence } from "framer-motion";

interface CharacterEditorProps {
  character: Character | null;
  onClose: () => void;
}

const personaHeaders: { [key in keyof StructuredPersona]: string } = {
  appearance: "Appearance:",
  personality: "Personality:",
  speakingStyle: "Speaking style:",
  background: "Background:",
  motivations: "Motivations:",
};

const initialStructuredPersona: StructuredPersona = {
  appearance: "",
  personality: "",
  speakingStyle: "",
  background: "",
  motivations: "",
};

const parsePersona = (personaText: string): StructuredPersona => {
  const result: StructuredPersona = { ...initialStructuredPersona };

  if (!personaText) return result;

  const headers = Object.values(personaHeaders);
  const regex = new RegExp(`(${headers.join("|")})`, "g");
  const parts = personaText.split(regex).slice(1);

  if (parts.length === 0) {
    result.personality = personaText;
    return result;
  }

  for (let i = 0; i < parts.length; i += 2) {
    const header = parts[i];
    const content = parts[i + 1] ? parts[i + 1].trim() : "";
    const key = (
      Object.keys(personaHeaders) as Array<keyof StructuredPersona>
    ).find((personaKey) => personaHeaders[personaKey] === header);

    if (key) result[key] = content;
  }

  return result;
};

const serializePersona = (structured: StructuredPersona): string =>
  (Object.keys(personaHeaders) as Array<keyof StructuredPersona>)
    .map((key) =>
      structured[key]?.trim()
        ? `${personaHeaders[key]}\n${structured[key].trim()}`
        : "",
    )
    .filter(Boolean)
    .join("\n\n");

const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500 mb-1.5";
const INPUT_CLASS =
  "w-full rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10";
const TEXTAREA_CLASS =
  "custom-scrollbar w-full resize-none rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-3 text-sm leading-relaxed text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10";

const personaFieldMeta: Record<
  keyof StructuredPersona,
  { icon: string; placeholder: string; rows: number }
> = {
  appearance: {
    icon: "character",
    placeholder: "Physical description, clothing, distinguishing features...",
    rows: 3,
  },
  personality: {
    icon: "brain",
    placeholder: "Core traits, emotional patterns, behavioral tendencies...",
    rows: 3,
  },
  speakingStyle: {
    icon: "send",
    placeholder: "Voice, vocabulary, speech rhythm, typical phrases...",
    rows: 2,
  },
  background: {
    icon: "book-open",
    placeholder: "Origins, history, formative events...",
    rows: 3,
  },
  motivations: {
    icon: "zap",
    placeholder: "Goals, fears, core desires, what drives their actions...",
    rows: 2,
  },
};

const personaFieldLabels: Record<keyof StructuredPersona, string> = {
  appearance: "Appearance",
  personality: "Personality",
  speakingStyle: "Speaking Style",
  background: "Background",
  motivations: "Motivations",
};

interface PersonaFieldProps {
  name: keyof StructuredPersona;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
}

const PersonaField = React.memo(function PersonaField({
  name,
  value,
  onChange,
}: PersonaFieldProps) {
  const meta = personaFieldMeta[name];
  const hasValue = value.trim().length > 0;
  const wordCount = hasValue ? value.trim().split(/\s+/).length : 0;

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span
          className={`inline-flex h-5 w-5 items-center justify-center rounded border transition-colors ${
            hasValue
              ? "border-crimson-500/40 bg-crimson-950/40 text-crimson-400"
              : "border-white/[0.07] bg-white/[0.03] text-zinc-600"
          }`}
        >
          <Icon name={meta.icon} className="h-3 w-3" />
        </span>
        <label
          htmlFor={name}
          className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500"
        >
          {personaFieldLabels[name]}
        </label>
        {hasValue && (
          <span className="ml-auto font-mono text-[10px] text-zinc-700">
            {wordCount}w
          </span>
        )}
      </div>
      <textarea
        name={name}
        id={name}
        value={value}
        onChange={onChange}
        rows={meta.rows}
        className={TEXTAREA_CLASS}
        placeholder={meta.placeholder}
      />
    </div>
  );
});

PersonaField.displayName = "PersonaField";

function CharacterEditor({ character, onClose }: CharacterEditorProps) {
  const { saveCharacter, generateCharacterProfile } = useCharacterStore();
  const [formData, setFormData] = useState<Partial<Character>>({
    name: "",
    avatar: "",
    greeting: "",
    description: "",
    persona: "",
    tags: [],
  });
  const [structuredPersona, setStructuredPersona] = useState<StructuredPersona>(
    initialStructuredPersona,
  );
  const [tags, setTags] = useState<string[]>([]);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isAIAssistOpen, setIsAIAssistOpen] = useState(false);
  const [aiConcept, setAiConcept] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setFormData(
      character || {
        name: "",
        avatar: "",
        greeting: "",
        description: "",
        persona: "",
        tags: [],
      },
    );
    setTags(character?.tags || []);
  }, [character]);

  useEffect(() => {
    setStructuredPersona(parsePersona(formData.persona || ""));
  }, [formData.persona]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData((previous) => ({
        ...previous,
        [e.target.name]: e.target.value,
      })),
    [],
  );

  const handleStructuredPersonaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setStructuredPersona((previous) => ({
        ...previous,
        [e.target.name as keyof StructuredPersona]: e.target.value,
      })),
    [],
  );

  const handleAddTag = useCallback(() => {
    const input = tagInputRef.current;

    if (!input || !input.value.trim()) return;

    const newTags = input.value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .filter((tag) => !tags.includes(tag));

    if (newTags.length > 0) {
      setTags((previous) => [...previous, ...newTags]);
    }

    input.value = "";
  }, [tags]);

  const handleRemoveTag = useCallback((tagToRemove: string) => {
    setTags((previous) => previous.filter((tag) => tag !== tagToRemove));
  }, []);

  const handleTagInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        handleAddTag();
      }

      if (
        e.key === "Backspace" &&
        tagInputRef.current?.value === "" &&
        tags.length > 0
      ) {
        handleRemoveTag(tags[tags.length - 1]);
      }
    },
    [handleAddTag, handleRemoveTag, tags],
  );

  const readFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;

    const reader = new FileReader();

    reader.onloadend = () =>
      setFormData((previous) => ({
        ...previous,
        avatar: reader.result as string,
      }));

    reader.readAsDataURL(file);
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.[0]) {
        readFile(e.target.files[0]);
      }
    },
    [readFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setIsDragging(false);

      if (e.dataTransfer.files?.[0]) {
        readFile(e.dataTransfer.files[0]);
      }
    },
    [readFile],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();

      const characterToSave: Character = {
        id: formData.id || crypto.randomUUID(),
        name: formData.name || "Unnamed Character",
        avatar: formData.avatar || "",
        greeting: formData.greeting || "",
        description: formData.description || "",
        persona: serializePersona(structuredPersona),
        tags: tags.map((tag) => tag.trim()).filter(Boolean),
        isImmutable: formData.isImmutable,
      };

      saveCharacter(characterToSave);
      onClose();
    },
    [formData, structuredPersona, tags, saveCharacter, onClose],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleGenerateClick = useCallback(async () => {
    if (!aiConcept.trim()) return;

    setIsGenerating(true);
    setGenerationError(null);

    try {
      const generatedProfile = await generateCharacterProfile(aiConcept);

      setFormData((previous) => ({
        ...previous,
        ...generatedProfile,
        id: previous.id,
        avatar: previous.avatar,
      }));
      setIsAIAssistOpen(false);
      setAiConcept("");
    } catch (error) {
      setGenerationError(
        `Generation failed: ${
          error instanceof Error ? error.message : "Unknown error."
        }`,
      );
    } finally {
      setIsGenerating(false);
    }
  }, [aiConcept, generateCharacterProfile]);

  const filledPersonaFields = Object.values(structuredPersona).filter((value) =>
    value.trim(),
  ).length;
  const totalPersonaFields = Object.keys(structuredPersona).length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.985 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="character-editor-title"
        className="relative flex h-[92vh] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] text-zinc-100 shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.05] p-2 text-zinc-300">
              <Icon name="character" className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="character-editor-title"
                className="text-sm font-semibold text-zinc-100"
              >
                {character ? "Edit Character" : "New Character"}
              </h2>
              <p className="text-[11px] text-zinc-500">
                {character
                  ? `Editing ${character.name}`
                  : "Build a new character profile"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsAIAssistOpen(!isAIAssistOpen);
                setGenerationError(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-all ${
                isAIAssistOpen
                  ? "border-violet-500/50 bg-violet-950/40 text-violet-200"
                  : "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              <Icon name="sparkles" className="h-3.5 w-3.5" />
              AI Assist
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="custom-scrollbar flex-1 overflow-y-auto">
            <AnimatePresence initial={false}>
              {isAIAssistOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div className="border-b border-white/[0.06] bg-violet-950/[0.12] px-5 py-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-lg border border-violet-500/30 bg-violet-950/30 p-2 text-violet-300">
                        <Icon name="sparkles" className="h-4 w-4" />
                      </div>
                      <div className="flex-1 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-violet-200">
                            AI Character Generator
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            Describe a concept and the AI will fill in all
                            persona fields.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            id="ai-concept"
                            value={aiConcept}
                            onChange={(e) => setAiConcept(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleGenerateClick();
                              }
                            }}
                            className="flex-1 rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 transition-all focus:border-violet-500/40 focus:ring-1 focus:ring-violet-500/20 disabled:opacity-50"
                            placeholder="e.g. A stoic elven assassin haunted by their past..."
                            disabled={isGenerating}
                          />
                          <button
                            type="button"
                            onClick={() => void handleGenerateClick()}
                            disabled={isGenerating || !aiConcept.trim()}
                            className="flex shrink-0 items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Icon
                              name={isGenerating ? "redo" : "sparkles"}
                              className={`h-4 w-4 ${
                                isGenerating ? "animate-spin" : ""
                              }`}
                            />
                            {isGenerating ? "Generating..." : "Generate"}
                          </button>
                        </div>
                        {generationError && (
                          <p className="text-[11px] text-red-400">
                            {generationError}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[280px_1fr]">
              <div className="flex flex-col border-b border-white/[0.06] lg:border-b-0 lg:border-r">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    className={`group relative block w-full overflow-hidden outline-none transition-all focus-visible:ring-1 focus-visible:ring-white/30 ${
                      isDragging ? "ring-2 ring-violet-500/50" : ""
                    }`}
                    aria-label={
                      formData.avatar
                        ? "Replace avatar image"
                        : "Upload avatar image"
                    }
                  >
                    {formData.avatar ? (
                      <>
                        <img
                          src={formData.avatar}
                          alt="Character avatar"
                          className="h-56 w-full object-cover object-top transition-opacity group-hover:opacity-75"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
                          <Icon name="edit" className="h-5 w-5 text-white" />
                          <span className="text-xs font-semibold text-white">
                            Replace Image
                          </span>
                        </div>
                      </>
                    ) : (
                      <div
                        className={`flex h-56 w-full flex-col items-center justify-center gap-3 border-b border-white/[0.06] transition-colors ${
                          isDragging
                            ? "bg-violet-950/20"
                            : "bg-white/[0.02] group-hover:bg-white/[0.04]"
                        }`}
                      >
                        <Icon
                          name="import"
                          className={`h-7 w-7 transition-colors ${
                            isDragging
                              ? "text-violet-400"
                              : "text-zinc-600 group-hover:text-zinc-400"
                          }`}
                        />
                        <div className="text-center">
                          <p
                            className={`text-xs font-semibold transition-colors ${
                              isDragging
                                ? "text-violet-300"
                                : "text-zinc-500 group-hover:text-zinc-300"
                            }`}
                          >
                            Drop image or click to upload
                          </p>
                          <p className="mt-0.5 text-[10px] text-zinc-700">
                            PNG - JPG - WEBP - GIF
                          </p>
                        </div>
                      </div>
                    )}
                  </button>
                  {formData.avatar && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((previous) => ({
                          ...previous,
                          avatar: "",
                        }))
                      }
                      className="absolute right-2 top-2 rounded-lg border border-white/10 bg-black/60 p-1.5 text-zinc-400 backdrop-blur-sm transition-colors hover:border-red-500/30 hover:text-red-400"
                      aria-label="Remove avatar"
                    >
                      <Icon name="delete" className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                  />
                </div>

                <div className="flex flex-1 flex-col gap-4 p-4">
                  <div>
                    <label htmlFor="name" className={LABEL_CLASS}>
                      Character Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      id="name"
                      value={formData.name}
                      onChange={handleChange}
                      className={INPUT_CLASS}
                      placeholder="What should they be called?"
                      required
                      pattern=".*\\S+.*"
                      title="Name cannot be empty."
                    />
                  </div>
                  <div>
                    <label htmlFor="description" className={LABEL_CLASS}>
                      Short Description
                    </label>
                    <textarea
                      name="description"
                      id="description"
                      value={formData.description}
                      onChange={handleChange}
                      rows={3}
                      className={TEXTAREA_CLASS}
                      placeholder="A brief summary shown in the character list..."
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Tags</label>
                    <div
                      onClick={() => tagInputRef.current?.focus()}
                      className="flex min-h-[40px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-2 transition-all focus-within:border-white/20 focus-within:ring-1 focus-within:ring-white/10"
                    >
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.05] py-0.5 pl-2 pr-1"
                        >
                          <span className="text-[11px] text-zinc-300">
                            {tag}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            className="rounded-full p-0.5 hover:bg-white/10"
                            aria-label={`Remove ${tag}`}
                          >
                            <Icon
                              name="close"
                              className="h-2.5 w-2.5 text-zinc-600"
                            />
                          </button>
                        </span>
                      ))}
                      <input
                        ref={tagInputRef}
                        type="text"
                        onKeyDown={handleTagInputKeyDown}
                        className="min-w-[80px] flex-grow bg-transparent text-xs text-zinc-300 outline-none placeholder:text-zinc-600"
                        placeholder={tags.length ? "" : "Add tags..."}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col">
                <div className="border-b border-white/[0.06] p-5">
                  <label htmlFor="greeting" className={LABEL_CLASS}>
                    Greeting Message
                  </label>
                  <p className="mb-2 text-[11px] text-zinc-600">
                    The opening message this character sends when a new chat
                    begins.
                  </p>
                  <textarea
                    name="greeting"
                    id="greeting"
                    value={formData.greeting}
                    onChange={handleChange}
                    rows={3}
                    className={TEXTAREA_CLASS}
                    placeholder={`"Greetings, traveler. I've been expecting you..."`}
                  />
                </div>

                <div className="p-5">
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                      <p className={LABEL_CLASS} style={{ marginBottom: 0 }}>
                        Persona
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-600">
                        These fields build the AI prompt defining this
                        character&apos;s identity and voice.
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <div className="flex gap-1">
                        {Array.from({ length: totalPersonaFields }).map(
                          (_, index) => (
                            <div
                              key={index}
                              className={`h-1 w-5 rounded-full transition-all duration-300 ${
                                index < filledPersonaFields
                                  ? "bg-crimson-500"
                                  : "bg-white/[0.08]"
                              }`}
                            />
                          ),
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-700">
                        {filledPersonaFields}/{totalPersonaFields} filled
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {(Object.keys(personaHeaders) as Array<
                      keyof StructuredPersona
                    >).map((key) => (
                      <PersonaField
                        key={key}
                        name={key}
                        value={structuredPersona[key]}
                        onChange={handleStructuredPersonaChange}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.06] bg-black/20 px-5 py-3">
            <p className="text-[11px] text-zinc-600">
              {filledPersonaFields === 0
                ? "No persona fields filled yet."
                : filledPersonaFields < totalPersonaFields
                  ? `${totalPersonaFields - filledPersonaFields} persona field${
                      totalPersonaFields - filledPersonaFields !== 1 ? "s" : ""
                    } remaining.`
                  : "All persona fields complete."}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg border border-crimson-500/50 bg-crimson-600 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-crimson-500"
              >
                Save Character
              </button>
            </div>
          </footer>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default CharacterEditor;
