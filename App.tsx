import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { useUIStore } from "./store/stores/uiStore";
import { useSettingsStore } from "./store/stores/settingsStore";
import { useCharacterStore } from "./store/stores/characterStore";
import { useWorldStore } from "./store/stores/worldStore";
import { useChatStore, Session, GroupSession } from "./store/stores/chatStore";
import { useAppStateForDebug } from "./store/selectors";
import { Character } from "./types";
import { logger } from "./services/logger";
import { AnimatePresence } from "framer-motion";
import BackgroundAnimation from "./components/BackgroundAnimation";
import ComponentErrorBoundary from "./components/ComponentErrorBoundary";
import ThemeApplicator from "./components/ThemeApplicator";
import LoadingIndicator from "./components/LoadingIndicator";
import ToastContainer from "./components/ToastContainer";
import { GM_CHARACTER, DEFAULT_CHARACTER } from "./constants";
import { warmWorldCache } from "./services/llmService";
import CommandPalette, { CommandAction } from "./components/CommandPalette";

// --- Lazy Loaded Components ---
const ChatWindow = lazy(() => import("./components/ChatWindow"));
const CharacterEditor = lazy(() => import("./components/CharacterEditor"));
const CharacterSelection = lazy(
  () => import("./components/CharacterSelection"),
);
const SettingsModal = lazy(() => import("./components/SettingsModal"));
const HistoryModal = lazy(() => import("./components/HistoryModal"));
const GroupChatSetup = lazy(() => import("./components/GroupChatSetup"));
const GroupChatWindow = lazy(() => import("./components/GroupChatWindow"));
const WorldsPage = lazy(() => import("./components/WorldsPage"));
const ConfirmationModal = lazy(() => import("./components/ConfirmationModal"));
const PersonaEditor = lazy(() => import("./components/PersonaEditor"));
const DebugWindow = lazy(() => import("./components/DebugWindow"));

function App() {
  const {
    currentView,
    isConfirmationModalOpen,
    handleCloseConfirmation,
    handleConfirm,
    confirmationAction,
    isInitialized,
    setInitialized,
    activeCharacterId,
    activeSessionId,
    activeGroupSessionId,
    setCurrentView,
    resetChatView,
    setActiveCharacterId,
    setActiveSessionId,
    setActiveGroupSessionId,
  } = useUIStore();

  const userPersona = useSettingsStore((state) => state.userPersona);
  const worlds = useWorldStore((state) => state.worlds);
  const characters = useCharacterStore((state) => state.characters);
  const appState = useAppStateForDebug();
  const {
    sessions,
    groupSessions,
    messages,
    characterSessions,
    newSession,
    forkChat,
    forkGroupChat,
  } = useChatStore();

  useEffect(() => {
    if (!isInitialized) {
      logger.log("Store initializing...");
      // This logic was previously in initStore
      const { _setCharacters, characters } = useCharacterStore.getState();
      let currentChars = characters;
      if (!currentChars.some((c) => c.id === GM_CHARACTER.id)) {
        currentChars = [GM_CHARACTER, ...currentChars];
      }
      if (currentChars.filter((c) => !c.isImmutable).length === 0) {
        if (!currentChars.some((c) => c.id === DEFAULT_CHARACTER.id)) {
          currentChars.push(DEFAULT_CHARACTER);
        }
      }
      _setCharacters(currentChars);
      setInitialized(true);
      logger.log("Store initialized");
    }
  }, [isInitialized, setInitialized]);

  // Effect for smart cache warming on startup
  useEffect(() => {
    if (isInitialized && worlds.length > 0) {
      const RECENT_SESSION_LIMIT = 5;

      const allSessionsWithTimestamps = [
        ...Object.values(sessions || {}).map((s: Session) => ({
          worldId: s.worldId,
          timestamp:
            s.messageIds.length > 0
              ? messages[s.messageIds[s.messageIds.length - 1]]?.timestamp || 0
              : 0,
        })),
        ...Object.values(groupSessions || {}).map((s: GroupSession) => ({
          worldId: s.worldId,
          timestamp:
            s.messageIds.length > 0
              ? messages[s.messageIds[s.messageIds.length - 1]]?.timestamp || 0
              : 0,
        })),
      ];

      const recentWorldIds = allSessionsWithTimestamps
        .filter((s) => s.worldId && s.timestamp > 0)
        .sort((a, b) => b.timestamp - a.timestamp)
        .map((s) => s.worldId!)
        .filter((id, index, self) => self.indexOf(id) === index)
        .slice(0, RECENT_SESSION_LIMIT);

      if (recentWorldIds.length > 0) {
        const worldsToWarm = worlds.filter((w) =>
          recentWorldIds.includes(w.id),
        );
        // Use queueMicrotask to defer this work slightly and not block the main thread.
        queueMicrotask(() => warmWorldCache(worldsToWarm));
      }
    }
  }, [isInitialized, worlds, sessions, groupSessions, messages]);

  useEffect(() => {
    const activeCharacter = characters.find((c) => c.id === activeCharacterId);
    if (
      (currentView === "CHAT" && (!activeCharacter || !activeSessionId)) ||
      (currentView === "GROUP_CHAT" && !activeGroupSessionId)
    ) {
      logger.log("Invalid state for view, redirecting to CHARACTER_SELECTION", {
        currentView,
        activeCharacterId,
        activeSessionId,
        activeGroupSessionId,
      });
      resetChatView();
    }
  }, [
    currentView,
    characters,
    activeCharacterId,
    activeSessionId,
    activeGroupSessionId,
    resetChatView,
  ]);

  // --- Modal State Management ---
  const [modals, setModals] = useState({
    characterEditor: false,
    personaEditor: false,
    settings: false,
    history: false,
    worlds: false,
    debug: false,
  });

  const openModal = useCallback((modal: keyof typeof modals) => {
    setModals((prev) => ({ ...prev, [modal]: true }));
  }, []);

  const closeModal = useCallback((modal: keyof typeof modals) => {
    setModals((prev) => ({ ...prev, [modal]: false }));
  }, []);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const closeCommandPalette = useCallback(
    () => setIsCommandPaletteOpen(false),
    [],
  );

  const isAnyModalOpen = useMemo(
    () => isConfirmationModalOpen || Object.values(modals).some(Boolean),
    [isConfirmationModalOpen, modals],
  );
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(
    null,
  );
  const handleNewCharacter = useCallback(() => {
    setEditingCharacter(null);
    openModal("characterEditor");
  }, [openModal]);
  const handleEditCharacter = useCallback(
    (character: Character) => {
      setEditingCharacter(character);
      openModal("characterEditor");
    },
    [openModal],
  );

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (isAnyModalOpen) return;
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isAnyModalOpen]);

  useEffect(() => {
    if (isAnyModalOpen && isCommandPaletteOpen) {
      setIsCommandPaletteOpen(false);
    }
  }, [isAnyModalOpen, isCommandPaletteOpen]);

  const commandActions = useMemo<CommandAction[]>(() => {
    const actions: CommandAction[] = [
      {
        id: "go-characters",
        label: "Go to Character Selection",
        description: "Return to your main character dashboard.",
        icon: "character",
        keywords: ["home", "characters", "dashboard"],
        run: () => resetChatView(),
      },
      {
        id: "new-character",
        label: "Create New Character",
        description: "Open character creator modal.",
        icon: "add",
        keywords: ["character", "create", "new"],
        run: () => handleNewCharacter(),
      },
      {
        id: "open-settings",
        label: "Open Settings",
        description: "Configure model, context, and behavior.",
        icon: "sliders",
        keywords: ["settings", "preferences", "config"],
        run: () => openModal("settings"),
      },
      {
        id: "open-history",
        label: "Open History",
        description: "Browse single and group chat history.",
        icon: "history",
        keywords: ["history", "sessions", "archive"],
        run: () => openModal("history"),
      },
      {
        id: "open-worlds",
        label: "Open Worlds",
        description: "Manage world lore and entries.",
        icon: "book-open",
        keywords: ["world", "lore"],
        run: () => openModal("worlds"),
      },
      {
        id: "open-persona",
        label: "Open Persona",
        description: "Edit your user persona profile.",
        icon: "character",
        keywords: ["persona", "profile", "user"],
        run: () => openModal("personaEditor"),
      },
      {
        id: "open-debug",
        label: "Open Debug Console",
        description: "Inspect app state and diagnostics.",
        icon: "terminal",
        keywords: ["debug", "console", "state"],
        run: () => openModal("debug"),
      },
      {
        id: "group-setup",
        label: "Start Group Chat Setup",
        description: "Pick characters and scenario for a group session.",
        icon: "users-2",
        keywords: ["group", "multi", "party"],
        run: () => setCurrentView("GROUP_CHAT_SETUP"),
      },
      {
        id: "new-gm-chat",
        label: "Start New GM Session",
        description: "Open a fresh chat with the GM character.",
        icon: "play",
        keywords: ["gm", "game master", "new session"],
        run: () => {
          const newSessionId = newSession(GM_CHARACTER.id);
          if (!newSessionId) return;
          setActiveCharacterId(GM_CHARACTER.id);
          setActiveSessionId(newSessionId);
          setCurrentView("CHAT");
        },
      },
    ];

    if (activeCharacterId) {
      const activeCharacter = characters.find(
        (c) => c.id === activeCharacterId,
      );
      actions.push({
        id: "new-chat-active-character",
        label: `New Chat with ${activeCharacter?.name || "Active Character"}`,
        description:
          "Start a fresh session with the currently selected character.",
        icon: "new-chat",
        keywords: ["new chat", "active", "session"],
        run: () => {
          const newSessionId = newSession(activeCharacterId);
          if (!newSessionId) return;
          setActiveSessionId(newSessionId);
          setCurrentView("CHAT");
        },
      });
    }

    if (activeSessionId && sessions[activeSessionId]) {
      const currentSession = sessions[activeSessionId];
      const forkFromMessageId = [...(currentSession.messageIds || [])]
        .reverse()
        .find((id) => messages[id]?.role === "assistant");
      if (forkFromMessageId) {
        actions.push({
          id: "fork-current-chat",
          label: "Fork Current Chat from Latest Reply",
          description: "Create a branch to explore a different direction.",
          icon: "fork",
          keywords: ["fork", "branch", "alternate"],
          run: () => {
            const newSessionId = forkChat(activeSessionId, forkFromMessageId);
            if (!newSessionId) return;
            setActiveSessionId(newSessionId);
            setCurrentView("CHAT");
          },
        });
      }
    }

    if (activeGroupSessionId && groupSessions[activeGroupSessionId]) {
      const currentGroupSession = groupSessions[activeGroupSessionId];
      const forkFromMessageId = [...(currentGroupSession.messageIds || [])]
        .reverse()
        .find((id) => messages[id]?.role === "assistant");
      if (forkFromMessageId) {
        actions.push({
          id: "fork-current-group-chat",
          label: "Fork Current Group Chat",
          description: "Branch this group session from the latest reply.",
          icon: "fork",
          keywords: ["fork", "group", "branch"],
          run: () => {
            const newSessionId = forkGroupChat(
              activeGroupSessionId,
              forkFromMessageId,
            );
            if (!newSessionId) return;
            setActiveGroupSessionId(newSessionId);
            setCurrentView("GROUP_CHAT");
          },
        });
      }
    }

    const chatCharacters = characters.slice(0, 15).map((character) => ({
      id: `chat-with-${character.id}`,
      label: `Chat with ${character.name}`,
      description: "Start a new direct session.",
      icon: "character",
      keywords: ["chat", character.name],
      run: () => {
        const newSessionId = newSession(character.id);
        if (!newSessionId) return;
        setActiveCharacterId(character.id);
        setActiveSessionId(newSessionId);
        setCurrentView("CHAT");
      },
    }));
    actions.push(...chatCharacters);

    const recentSingleSessions = Object.entries(
      characterSessions || {},
    ).flatMap(([characterId, sessionIds]: [string, string[]]) =>
      sessionIds
        .map((sessionId) => {
          const session = sessions[sessionId];
          if (!session || session.messageIds.length === 0) return null;
          const lastId = session.messageIds[session.messageIds.length - 1];
          const lastTimestamp = messages[lastId]?.timestamp || 0;
          const characterName =
            characters.find((c) => c.id === characterId)?.name ||
            "Unknown Character";
          return {
            id: sessionId,
            characterId,
            label: `Resume: ${characterName}`,
            timestamp: lastTimestamp,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    );

    const recentGroupSessions = Object.values(groupSessions || {})
      .map((session: GroupSession) => {
        if (session.messageIds.length === 0) return null;
        const lastId = session.messageIds[session.messageIds.length - 1];
        const lastTimestamp = messages[lastId]?.timestamp || 0;
        return {
          id: session.id,
          label: `Resume Group: ${session.title}`,
          timestamp: lastTimestamp,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const recentSessionActions = [
      ...recentSingleSessions.map((item) => ({
        id: `resume-single-${item.id}`,
        label: item.label,
        description: "Jump back into this single-character session.",
        icon: "history",
        timestamp: item.timestamp,
        run: () => {
          setActiveCharacterId(item.characterId);
          setActiveSessionId(item.id);
          setCurrentView("CHAT");
        },
      })),
      ...recentGroupSessions.map((item) => ({
        id: `resume-group-${item.id}`,
        label: item.label,
        description: "Jump back into this group session.",
        icon: "history",
        timestamp: item.timestamp,
        run: () => {
          setActiveGroupSessionId(item.id);
          setCurrentView("GROUP_CHAT");
        },
      })),
    ]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 10)
      .map(({ timestamp: _timestamp, ...action }) => action);

    actions.push(...recentSessionActions);

    return actions;
  }, [
    resetChatView,
    handleNewCharacter,
    openModal,
    setCurrentView,
    activeCharacterId,
    characters,
    newSession,
    setActiveSessionId,
    setActiveCharacterId,
    activeSessionId,
    sessions,
    messages,
    forkChat,
    activeGroupSessionId,
    groupSessions,
    forkGroupChat,
    setActiveGroupSessionId,
    characterSessions,
  ]);

  const renderView = () => {
    switch (currentView) {
      case "CHAT":
        if (!activeCharacterId || !activeSessionId) return null;
        return <ChatWindow onNavigateToHistory={() => openModal("history")} />;
      case "GROUP_CHAT_SETUP":
        return (
          <GroupChatSetup
            onBack={() => setCurrentView("CHARACTER_SELECTION")}
          />
        );
      case "GROUP_CHAT":
        if (!activeGroupSessionId) return null;
        return (
          <GroupChatWindow onNavigateToHistory={() => openModal("history")} />
        );
      case "CHARACTER_SELECTION":
      default:
        return (
          <CharacterSelection
            onNewCharacter={handleNewCharacter}
            onEditCharacter={handleEditCharacter}
            onNavigateToSettings={() => openModal("settings")}
            onNavigateToHistory={() => openModal("history")}
            onNavigateToGroupSetup={() => setCurrentView("GROUP_CHAT_SETUP")}
            onNavigateToWorlds={() => openModal("worlds")}
            onNavigateToPersona={() => openModal("personaEditor")}
            onNavigateToDebug={() => openModal("debug")}
          />
        );
    }
  };

  return (
    <div className="h-screen w-full text-slate-100 font-sans overflow-hidden relative">
      <ThemeApplicator />
      <BackgroundAnimation />
      <ToastContainer />
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={closeCommandPalette}
        actions={commandActions}
      />
      <ComponentErrorBoundary componentName="Main View">
        <Suspense
          fallback={<LoadingIndicator fullscreen message="Loading View..." />}
        >
          {renderView()}
        </Suspense>
      </ComponentErrorBoundary>

      {/* --- Modals --- */}
      <AnimatePresence>
        {modals.characterEditor && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Character Editor Modal">
              <CharacterEditor
                character={editingCharacter}
                onClose={() => closeModal("characterEditor")}
              />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {modals.personaEditor && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Persona Editor Modal">
              <PersonaEditor
                persona={userPersona}
                onClose={() => closeModal("personaEditor")}
              />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {modals.settings && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Settings Modal">
              <SettingsModal onClose={() => closeModal("settings")} />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {modals.history && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="History Modal">
              <HistoryModal onClose={() => closeModal("history")} />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {modals.worlds && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Worlds Modal">
              <WorldsPage
                worlds={worlds}
                onClose={() => closeModal("worlds")}
              />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {isConfirmationModalOpen && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Confirmation Modal">
              <ConfirmationModal
                onClose={handleCloseConfirmation}
                onConfirm={handleConfirm}
                title={confirmationAction?.title || ""}
                message={confirmationAction?.message || ""}
                confirmButtonText={confirmationAction?.confirmText}
                confirmButtonVariant={confirmationAction?.confirmVariant}
              />
            </ComponentErrorBoundary>
          </Suspense>
        )}
        {modals.debug && (
          <Suspense fallback={null}>
            <ComponentErrorBoundary componentName="Debug Window Modal">
              <DebugWindow
                onClose={() => closeModal("debug")}
                appState={appState}
              />
            </ComponentErrorBoundary>
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
