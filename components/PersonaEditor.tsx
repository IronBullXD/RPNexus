import React, { useState, useEffect, useRef } from "react";
import { Persona } from "../types";
import { Icon } from "./Icon";
import Avatar from "./Avatar";
import { useSettingsStore } from "../store/stores/settingsStore";
import { motion } from "framer-motion";

interface PersonaEditorProps {
  persona: Persona;
  onClose: () => void;
}

const DESCRIPTION_LIMIT = 1000;
const RING_RADIUS = 10;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const INPUT_CLASS =
  "block w-full rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-2.5 text-sm text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10";
const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500 mb-1.5";

const PersonaEditor: React.FC<PersonaEditorProps> = ({ persona, onClose }) => {
  const { savePersona } = useSettingsStore();
  const [formData, setFormData] = useState<Persona>(persona);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFormData(persona);
  }, [persona]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setFormData((p) => ({ ...p, [e.target.name]: e.target.value }));

  const readAvatarFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onloadend = () =>
      setFormData((p) => ({ ...p, avatar: reader.result as string }));
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) readAvatarFile(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) readAvatarFile(e.dataTransfer.files[0]);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    savePersona(formData);
    onClose();
  };

  useEffect(() => {
    const previouslyFocusedElement = document.activeElement as HTMLElement | null;
    window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);

      if (focusableElements.length === 0) {
        e.preventDefault();
        return;
      }

      const firstEl = focusableElements[0];
      const lastEl = focusableElements[focusableElements.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (active === firstEl || !dialog.contains(active)) {
          e.preventDefault();
          lastEl.focus();
        }
        return;
      }
      if (active === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedElement?.focus();
    };
  }, [onClose]);

  const descriptionChars = formData.description.length;
  const descriptionProgress = Math.min(descriptionChars / DESCRIPTION_LIMIT, 1);
  const descriptionStrokeOffset = RING_CIRCUMFERENCE * (1 - descriptionProgress);
  const isNearLimit = descriptionChars >= DESCRIPTION_LIMIT * 0.85;
  const isAtLimit = descriptionChars >= DESCRIPTION_LIMIT;
  const progressColor = isAtLimit
    ? "#f87171"
    : isNearLimit
      ? "#fbbf24"
      : "rgba(255,255,255,0.3)";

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
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="persona-editor-title"
        className="relative flex w-[min(820px,96vw)] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] text-zinc-100 shadow-[0_40px_100px_rgb(0_0_0_/_0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.05] p-2 text-zinc-300">
              <Icon name="edit" className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="persona-editor-title"
                className="text-sm font-semibold text-zinc-100"
              >
                Persona Profile
              </h2>
              <p className="text-[11px] text-zinc-500">
                Define how you appear and behave across sessions.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close persona editor"
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] p-1.5 text-zinc-500 transition-colors hover:border-white/20 hover:text-zinc-200"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="p-5">
            <div className="grid items-start gap-5 lg:grid-cols-[180px_1fr]">
              <div className="space-y-2">
                <p className={LABEL_CLASS}>Avatar</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  className={`group relative block w-full overflow-hidden rounded-xl border outline-none transition-all duration-150 focus-visible:ring-1 focus-visible:ring-white/30 ${
                    isDragging
                      ? "border-white/30 bg-white/[0.06]"
                      : formData.avatar
                        ? "border-white/[0.08] hover:border-white/20"
                        : "border-dashed border-white/[0.10] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
                  }`}
                  aria-label={formData.avatar ? "Replace persona avatar" : "Upload persona avatar"}
                >
                  {formData.avatar ? (
                    <>
                      <Avatar
                        src={formData.avatar}
                        alt="Persona avatar"
                        shape="square"
                        className="aspect-square w-full object-cover"
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        <Icon name="import" className="h-5 w-5 text-zinc-200" />
                        <span className="text-[11px] font-semibold text-zinc-200">Replace</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 px-4 text-center">
                      <Icon
                        name="import"
                        className="h-7 w-7 text-zinc-600 transition-colors group-hover:text-zinc-400"
                      />
                      <p className="text-[11px] font-semibold text-zinc-600 transition-colors group-hover:text-zinc-400">
                        Drop or click
                      </p>
                      <p className="text-[10px] text-zinc-700">PNG · JPG · WEBP · GIF</p>
                    </div>
                  )}
                </button>

                {formData.avatar && (
                  <button
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, avatar: "" }))}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/[0.06] py-1.5 text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-500/[0.12]"
                  >
                    <Icon name="delete" className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  accept="image/png, image/jpeg, image/webp, image/gif"
                />
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="name" className={LABEL_CLASS}>
                    Display Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    id="name"
                    ref={nameInputRef}
                    value={formData.name}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                    placeholder="How should characters address you?"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="description" className={LABEL_CLASS}>
                    Persona Description
                  </label>
                  <p className="mb-2 text-[11px] text-zinc-600">
                    Describe your role, personality, tone, and interaction style.
                  </p>
                  <div className="relative">
                    <textarea
                      name="description"
                      id="description"
                      value={formData.description}
                      onChange={handleChange}
                      rows={6}
                      maxLength={DESCRIPTION_LIMIT}
                      aria-describedby="description-limit"
                      className="custom-scrollbar block w-full resize-none rounded-lg border border-white/[0.08] bg-black/40 px-3.5 py-3 pb-10 text-sm leading-relaxed text-zinc-100 outline-none transition-all duration-150 placeholder:text-zinc-600 focus:border-white/20 focus:bg-black/60 focus:ring-1 focus:ring-white/10"
                      placeholder="Example: A diplomatic strategist who stays calm under pressure, speaks clearly, and favors practical solutions over drama."
                    />
                    <div
                      id="description-limit"
                      className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2"
                    >
                      <span
                        className={`font-mono text-[10px] ${
                          isAtLimit
                            ? "text-red-400"
                            : isNearLimit
                              ? "text-amber-400"
                              : "text-zinc-600"
                        }`}
                      >
                        {descriptionChars}/{DESCRIPTION_LIMIT}
                      </span>
                      <div className="relative h-6 w-6">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-full w-full -rotate-90"
                          aria-hidden="true"
                        >
                          <circle
                            cx="12"
                            cy="12"
                            r={RING_RADIUS}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="2.5"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r={RING_RADIUS}
                            fill="none"
                            stroke={progressColor}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={descriptionStrokeOffset}
                            style={{ transition: "stroke-dashoffset 0.15s, stroke 0.15s" }}
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-white/[0.06] bg-black/20 px-5 py-3">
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
              Save Persona
            </button>
          </footer>
        </form>
      </motion.div>
    </motion.div>
  );
};

export default PersonaEditor;
