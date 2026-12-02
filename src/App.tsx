import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Cloud, LogIn, LogOut, PanelLeftOpen, Plus, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type {
  Attachment,
  ChatMessage,
  Conversation,
  ModelId,
  Project,
  ThemeMode,
  WorkspaceSettings,
} from './types/chat';
import {
  deriveChatTitle,
  loadActiveChatId,
  loadConversations,
  loadProjects,
  loadSettings,
  loadSidebarOpen,
  loadTheme,
  saveActiveChatId,
  saveConversations,
  saveProjects,
  saveSettings,
  saveSidebarOpen,
  saveTheme,
} from './utils/storage';
import {
  deleteConversationFromCloud,
  deleteProjectFromCloud,
  fetchCloudWorkspace,
  getSupabase,
  syncConversationToCloud,
  syncProjectToCloud,
  syncSettingsToCloud,
} from './lib/supabase';
import { ProjectModal } from './components/ProjectModal';
import { streamChatCompletion } from './services/chatApi';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { MessageItem } from './components/MessageItem';
import { ChatComposer } from './components/ChatComposer';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { AuthGate } from './components/AuthGate';
import { RaLogo } from './components/RaLogo';
import type { Artifact } from './utils/artifacts';
import { extractArtifacts } from './utils/artifacts';
import { ArtifactPanel } from './components/ArtifactPanel';

const makeUuid = () => crypto.randomUUID();

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [activeArtifact, setActiveArtifact] = useState<Artifact | null>(null);

  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const savedId = loadActiveChatId();
    const loaded = loadConversations();
    if (savedId && loaded.some((c) => c.id === savedId)) {
      return savedId;
    }
    return null;
  });
  const [settings, setSettings] = useState<WorkspaceSettings>(() => loadSettings());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => loadSidebarOpen());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<Attachment | null>(null);

  const [streamingState, setStreamingState] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pendingMessageRef = useRef<{ text: string; attachments: Attachment[] } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const [showScrollButton, setShowScrollButton] = useState(false);

  // Initialize Supabase Auth listener & load cloud workspace on sign-in
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      const supabase = await getSupabase();
      if (!supabase || !active) {
        setAuthLoading(false);
        return;
      }

      const loadUserData = async (currentUser: User | null) => {
        if (!active) return;
        setUser(currentUser);
        setAuthLoading(false);
        if (!currentUser) return;

        setAuthOpen(false);
        if (pendingMessageRef.current) {
          const pending = pendingMessageRef.current;
          pendingMessageRef.current = null;
          setTimeout(() => {
            handleSendMessage(pending.text, pending.attachments);
          }, 150);
        }

        setIsSyncing(true);
        try {
          const cloud = await fetchCloudWorkspace(currentUser.id);
          if (!active) return;
          if (cloud.conversations.length > 0) {
            setConversations(cloud.conversations);
          }
          if (cloud.projects.length > 0) {
            setProjects(cloud.projects);
          }
          if (cloud.settings) {
            setSettings((prev) => ({ ...prev, ...cloud.settings }));
          }
          if (cloud.theme) {
            setTheme(cloud.theme);
          }
        } finally {
          if (active) setIsSyncing(false);
        }
      };

      const { data } = await supabase.auth.getSession();
      await loadUserData(data.session?.user ?? null);

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        void loadUserData(session?.user ?? null);
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
    if (user) {
      void syncSettingsToCloud(user.id, settings, theme);
    }
  }, [theme]);

  useEffect(() => {
    const res = saveConversations(conversations);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    }
  }, [conversations]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveChatId(activeChatId);
  }, [activeChatId]);

  useEffect(() => {
    saveSettings(settings);
    if (user) {
      void syncSettingsToCloud(user.id, settings, theme);
    }
  }, [settings]);

  useEffect(() => {
    if (window.innerWidth >= 1024) {
      saveSidebarOpen(sidebarOpen);
    }
  }, [sidebarOpen]);

  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewImage(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [previewImage]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChatId) ?? null,
    [conversations, activeChatId]
  );

  const selectedModel: ModelId = activeConversation?.model ?? settings.defaultModel;
  const isStreaming = streamingState !== null;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    shouldAutoScrollRef.current = nearBottom;
    setShowScrollButton(!nearBottom && el.scrollHeight > el.clientHeight + 160);
  }, []);

  const lastMessageContent =
    activeConversation?.messages[activeConversation.messages.length - 1]?.content ?? '';
  const messageCount = activeConversation?.messages.length ?? 0;

  useEffect(() => {
    if (!activeConversation) {
      setShowScrollButton(false);
      return;
    }
    if (shouldAutoScrollRef.current) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTo({
          top: el.scrollHeight,
          behavior: isStreaming ? 'auto' : 'smooth',
        });
      }
    }
  }, [activeChatId, messageCount, lastMessageContent, isStreaming, activeConversation]);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingState(null);
  }, []);

  const runStreamForMessages = useCallback(
    async (
      chatId: string,
      chatTitle: string,
      chatCreatedAt: number,
      historyForModel: ChatMessage[],
      model: ModelId
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const targetConv = conversations.find((c) => c.id === chatId);
      const projId = targetConv?.projectId || activeProjectId;
      const project = projId ? projects.find((p) => p.id === projId) : null;

      let effectiveSystemInstruction = settings.systemInstruction;
      if (project) {
        const parts = [];
        if (project.systemPrompt) parts.push(`Project Instructions (${project.name}):\n${project.systemPrompt}`);
        if (project.knowledgeText) parts.push(`Project Knowledge / Reference Notes:\n${project.knowledgeText}`);
        if (effectiveSystemInstruction) parts.push(effectiveSystemInstruction);
        effectiveSystemInstruction = parts.join('\n\n');
      }

      const assistantMsgId = makeUuid();
      const placeholder: ChatMessage = {
        id: assistantMsgId,
        role: 'model',
        content: '',
        createdAt: Date.now(),
        model,
      };

      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  model,
                  projectId: projId || c.projectId || null,
                  messages: [...historyForModel, placeholder],
                  updatedAt: Date.now(),
                }
              : c
          )
          .sort((a, b) => b.updatedAt - a.updatedAt)
      );

      setStreamingState({ chatId, messageId: assistantMsgId });
      shouldAutoScrollRef.current = true;

      let accumulated = '';
      let collectedSources: { title: string; uri: string }[] | undefined;

      try {
        await streamChatCompletion({
          model,
          messages: historyForModel,
          systemInstruction: effectiveSystemInstruction,
          useWebSearch,
          signal: controller.signal,
          onDelta: (delta) => {
            accumulated += delta;
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== chatId) return c;
                return {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: m.content + delta } : m
                  ),
                };
              })
            );
          },
          onSources: (sources) => {
            collectedSources = sources;
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== chatId) return c;
                return {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, sources } : m
                  ),
                };
              })
            );
          },
        });

        const generatedArtifacts = extractArtifacts(accumulated);
        if (generatedArtifacts.length > 0) {
          setActiveArtifact(generatedArtifacts[generatedArtifacts.length - 1]);
        }

        // Sync completed turn to Supabase if signed in
        if (user && accumulated.trim().length > 0) {
          const finalMessages: ChatMessage[] = [
            ...historyForModel,
            { ...placeholder, content: accumulated, sources: collectedSources },
          ];
          void syncConversationToCloud(user.id, {
            id: chatId,
            title: chatTitle,
            model,
            projectId: projId || null,
            messages: finalMessages,
            createdAt: chatCreatedAt,
            updatedAt: Date.now(),
          });
        }
      } catch (err) {
        const isAbort =
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError');

        if (!isAbort) {
          const errorText =
            err instanceof Error
              ? err.message
              : 'Something went wrong while contacting Gemini. Please try again.';
          if (
            errorText.toLowerCase().includes('authentication') ||
            errorText.toLowerCase().includes('401') ||
            errorText.toLowerCase().includes('authorization')
          ) {
            setAuthOpen(true);
          }
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== chatId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, error: errorText } : m
                ),
              };
            })
          );
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamingState(null);
        }
      }
    },
    [conversations, activeProjectId, projects, settings.systemInstruction, useWebSearch, user]
  );

  const handleSendMessage = useCallback(
    (text: string, attachments: Attachment[] = []) => {
      const trimmed = text.trim();
      if (!trimmed && attachments.length === 0) return;
      if (isStreaming) return;

      if (!user) {
        pendingMessageRef.current = { text: trimmed, attachments };
        setAuthOpen(true);
        return;
      }

      const userMessage: ChatMessage = {
        id: makeUuid(),
        role: 'user',
        content: trimmed,
        attachments: attachments.length > 0 ? attachments : undefined,
        createdAt: Date.now(),
      };

      if (!activeConversation) {
        const newChatId = makeUuid();
        const now = Date.now();
        const newTitle = deriveChatTitle(trimmed, attachments[0]?.name);
        const newChat: Conversation = {
          id: newChatId,
          title: newTitle,
          messages: [userMessage],
          model: selectedModel,
          projectId: activeProjectId,
          createdAt: now,
          updatedAt: now,
        };

        setConversations((prev) => [newChat, ...prev]);
        setActiveChatId(newChatId);
        void runStreamForMessages(newChatId, newTitle, now, [userMessage], selectedModel);
      } else {
        const updatedHistory = [...activeConversation.messages, userMessage];
        const nextTitle =
          activeConversation.messages.length === 0
            ? deriveChatTitle(trimmed, attachments[0]?.name)
            : activeConversation.title;

        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversation.id
              ? { ...c, title: nextTitle, messages: updatedHistory, updatedAt: Date.now() }
              : c
          )
        );
        void runStreamForMessages(
          activeConversation.id,
          nextTitle,
          activeConversation.createdAt,
          updatedHistory,
          selectedModel
        );
      }
    },
    [activeConversation, isStreaming, runStreamForMessages, selectedModel, user]
  );

  const handleEditResend = useCallback(
    (messageId: string, newContent: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return;

      const target = activeConversation.messages[idx];
      if (target.role !== 'user') return;

      const updatedUserMessage: ChatMessage = {
        ...target,
        content: newContent,
        createdAt: Date.now(),
      };

      const truncatedHistory = [
        ...activeConversation.messages.slice(0, idx),
        updatedUserMessage,
      ];

      let nextTitle = activeConversation.title;
      if (idx === 0) {
        nextTitle = deriveChatTitle(newContent, target.attachments?.[0]?.name);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversation.id ? { ...c, title: nextTitle } : c
          )
        );
      }

      void runStreamForMessages(
        activeConversation.id,
        nextTitle,
        activeConversation.createdAt,
        truncatedHistory,
        selectedModel
      );
    },
    [activeConversation, isStreaming, runStreamForMessages, selectedModel]
  );

  const handleRegenerate = useCallback(
    (assistantMessageId: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx <= 0) return;

      const historyUpToPrompt = activeConversation.messages.slice(0, idx);
      const lastUserIdx = [...historyUpToPrompt].reverse().findIndex((m) => m.role === 'user');
      if (lastUserIdx === -1) return;

      const trimmedHistory = historyUpToPrompt.slice(0, historyUpToPrompt.length - lastUserIdx);
      void runStreamForMessages(
        activeConversation.id,
        activeConversation.title,
        activeConversation.createdAt,
        trimmedHistory,
        selectedModel
      );
    },
    [activeConversation, isStreaming, runStreamForMessages, selectedModel]
  );

  const handleSelectModel = useCallback(
    (model: ModelId) => {
      if (activeConversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversation.id ? { ...c, model } : c))
        );
      }
      setSettings((prev) => ({ ...prev, defaultModel: model }));
    },
    [activeConversation]
  );

  const handleNewChat = useCallback(() => {
    stopGeneration();
    setActiveChatId(null);
    shouldAutoScrollRef.current = true;
    setShowScrollButton(false);
  }, [stopGeneration]);

  const handleSelectChat = useCallback(
    (id: string) => {
      if (id === activeChatId) return;
      stopGeneration();
      setActiveChatId(id);
      shouldAutoScrollRef.current = true;
    },
    [activeChatId, stopGeneration]
  );

  const handleRenameChat = useCallback(
    (id: string, newTitle: string) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const updated = { ...c, title: newTitle, updatedAt: Date.now() };
          if (user) void syncConversationToCloud(user.id, updated);
          return updated;
        })
      );
    },
    [user]
  );

  const handleDeleteChat = useCallback(
    (id: string) => {
      if (streamingState?.chatId === id) {
        stopGeneration();
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        setActiveChatId(null);
      }
      if (user) {
        void deleteConversationFromCloud(id);
      }
    },
    [activeChatId, stopGeneration, streamingState?.chatId, user]
  );

  const handleSignOut = useCallback(async () => {
    const supabase = await getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }, []);

  const handleExportChats = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspace: 'RA',
      settings,
      conversations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ra-chats-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [conversations, settings]);

  const handleClearAllChats = useCallback(() => {
    stopGeneration();
    if (user) {
      for (const c of conversations) {
        void deleteConversationFromCloud(c.id);
      }
    }
    setConversations([]);
    setActiveChatId(null);
    setStorageWarning(null);
  }, [conversations, stopGeneration, user]);

  if (authLoading) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-[#FAF9F6] dark:bg-[#1A1917]">
        <div className="flex flex-col items-center gap-3">
          <RaLogo size="md" />
          <p className="text-xs text-[#666258] dark:text-[#A8A297] animate-pulse">Loading workspace…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSuccess={() => {}} />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#FAF9F6] dark:bg-[#1A1917] text-[#1C1B18] dark:text-[#F2EFE9]">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        conversations={conversations}
        projects={projects}
        activeChatId={activeChatId}
        activeProjectId={activeProjectId}
        onSelectChat={handleSelectChat}
        onSelectProject={setActiveProjectId}
        onNewChat={handleNewChat}
        onNewProject={() => {
          setEditingProject(null);
          setProjectModalOpen(true);
        }}
        onEditProject={(p) => {
          setEditingProject(p);
          setProjectModalOpen(true);
        }}
        onRenameChat={handleRenameChat}
        onDeleteChat={handleDeleteChat}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setSettingsOpen(true)}
        hasSystemInstruction={settings.systemInstruction.trim().length > 0}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-3 sm:px-5 border-b border-[#ECE8DF] dark:border-[#262420] bg-[#FAF9F6]/90 dark:bg-[#1A1917]/90 backdrop-blur-sm z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] shrink-0 cursor-pointer ${
                sidebarOpen ? 'lg:hidden' : ''
              }`}
              aria-label="Open sidebar"
              title="Open sidebar"
            >
              <PanelLeftOpen className="w-[18px] h-[18px]" />
            </button>

            {activeConversation ? (
              <h1 className="text-sm font-medium text-[#1C1B18] dark:text-[#F2EFE9] truncate">
                {activeConversation.title}
              </h1>
            ) : (
              <div className={`flex items-center gap-2 ${sidebarOpen ? 'lg:hidden' : ''}`}>
                <RaLogo size="xs" />
                <span className="font-serif text-base font-medium tracking-tight text-[#1C1B18] dark:text-[#F2EFE9] whitespace-nowrap">
                  RA
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeConversation && (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A463E] dark:text-[#CFC9BE] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="Start new chat"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <span
                  title={`Synced as ${user.email}`}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                >
                  <Cloud className="w-3 h-3" />
                  <span>{isSyncing ? 'Syncing...' : user.email?.split('@')[0]}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-[#B85A3A] hover:bg-[#A34D30] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        {storageWarning && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 px-4 py-2 text-xs bg-[#D97706]/10 border-b border-[#D97706]/25 text-[#92400E] dark:text-[#FCD34D]"
          >
            <span>{storageWarning}</span>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Dismiss storage warning"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto scroll-smooth"
        >
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="min-h-full flex flex-col">
              <WelcomeScreen onSelectPrompt={(prompt) => handleSendMessage(prompt, [])} />
            </div>
          ) : (
            <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-7">
              {activeConversation.messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  theme={theme}
                  isStreaming={
                    streamingState?.chatId === activeConversation.id &&
                    streamingState?.messageId === msg.id
                  }
                  isDisabled={isStreaming}
                  onEditResend={handleEditResend}
                  onRegenerate={handleRegenerate}
                  onPreviewImage={setPreviewImage}
                  onOpenArtifact={setActiveArtifact}
                />
              ))}
              <div ref={bottomSentinelRef} className="h-1" aria-hidden="true" />
            </div>
          )}
        </main>

        {showScrollButton && activeConversation && (
          <div className="pointer-events-none absolute bottom-[148px] inset-x-0 flex justify-center z-20">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="pointer-events-auto inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#3A3731] text-[#4A463E] dark:text-[#CFC9BE] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] shadow-md transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] cursor-pointer"
              aria-label="Scroll to latest message"
              title="Scroll to bottom"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          </div>
        )}

        <ChatComposer
          selectedModel={selectedModel}
          onSelectModel={handleSelectModel}
          useWebSearch={useWebSearch}
          onToggleWebSearch={() => setUseWebSearch((v) => !v)}
          isStreaming={isStreaming}
          onSend={handleSendMessage}
          onStop={stopGeneration}
        />
      </div>

      {activeArtifact && (
        <ArtifactPanel
          artifact={activeArtifact}
          theme={theme}
          onClose={() => setActiveArtifact(null)}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={setSettings}
        theme={theme}
        onSetTheme={setTheme}
        conversationCount={conversations.length}
        onExportChats={handleExportChats}
        onClearAllChats={handleClearAllChats}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => {
          setAuthOpen(false);
          pendingMessageRef.current = null;
        }}
        message="Sign in or create an account to continue chatting with RA."
      />

      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        project={editingProject}
        onSave={(proj) => {
          setProjects((prev) => {
            const exists = prev.some((p) => p.id === proj.id);
            const next = exists ? prev.map((p) => (p.id === proj.id ? proj : p)) : [proj, ...prev];
            saveProjects(next);
            if (user) {
              void syncProjectToCloud(user.id, proj);
            }
            return next;
          });
        }}
        onDelete={(projId) => {
          setProjects((prev) => {
            const next = prev.filter((p) => p.id !== projId);
            saveProjects(next);
            if (activeProjectId === projId) {
              setActiveProjectId(null);
            }
            if (user) {
              void deleteProjectFromCloud(projId);
            }
            return next;
          });
        }}
        theme={theme}
      />

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Image preview: ${previewImage.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/75 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[88vh] flex flex-col items-center"
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-11 right-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage.data}
              alt={previewImage.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[82vh] rounded-xl object-contain shadow-2xl"
            />
            <p className="mt-2.5 text-xs text-white/80">{previewImage.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}