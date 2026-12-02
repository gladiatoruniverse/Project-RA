import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  Check,
  FolderKanban,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, Project, ThemeMode } from '../types/chat';
import { RaLogo } from './RaLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  projects: Project[];
  activeChatId: string | null;
  activeProjectId: string | null;
  onSelectChat: (id: string) => void;
  onSelectProject: (projectId: string | null) => void;
  onNewChat: () => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onRenameChat: (id: string, newTitle: string) => void;
  onDeleteChat: (id: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  hasSystemInstruction: boolean;
}

interface GroupedChats {
  label: string;
  items: Conversation[];
}

function groupConversationsByDate(conversations: Conversation[]): GroupedChats[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfLast7Days = startOfToday - 7 * 86_400_000;

  const groups: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  };

  for (const conv of conversations) {
    const ts = conv.updatedAt;
    if (ts >= startOfToday) {
      groups.Today.push(conv);
    } else if (ts >= startOfYesterday) {
      groups.Yesterday.push(conv);
    } else if (ts >= startOfLast7Days) {
      groups['Previous 7 Days'].push(conv);
    } else {
      groups.Older.push(conv);
    }
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  conversations,
  projects,
  activeChatId,
  activeProjectId,
  onSelectChat,
  onSelectProject,
  onNewChat,
  onNewProject,
  onEditProject,
  onRenameChat,
  onDeleteChat,
  theme,
  onToggleTheme,
  onOpenSettings,
  hasSystemInstruction,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const filteredConversations = useMemo(() => {
    let list = conversations;
    if (activeProjectId !== null) {
      list = list.filter((c) => c.projectId === activeProjectId);
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((conv) => {
      if (conv.title.toLowerCase().includes(q)) return true;
      return conv.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [conversations, activeProjectId, searchQuery]);

  const grouped = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations]
  );

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const startRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(null);
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameChat(editingId, trimmed);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleSelect = (id: string) => {
    if (editingId === id) return;
    setConfirmDeleteId(null);
    onSelectChat(id);
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  const handleNewChatClick = () => {
    setConfirmDeleteId(null);
    setEditingId(null);
    onNewChat();
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  return (
    <>
      {/* Mobile / Tablet Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-black/35 backdrop-blur-[1px] transition-opacity duration-200 lg:hidden ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Sidebar Panel */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col h-full bg-[#F3F1EC] dark:bg-[#141311] border-r border-[#E6E2D8] dark:border-[#292723] transition-[transform,width] duration-200 ease-out overflow-hidden shrink-0 ${
          isOpen
            ? 'translate-x-0 w-[272px]'
            : '-translate-x-full lg:translate-x-0 w-[272px] lg:w-0 lg:border-r-0'
        }`}
      >
        <div className="flex flex-col h-full w-[272px]">
          {/* Brand Row */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <button
              type="button"
              onClick={handleNewChatClick}
              className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] rounded-lg pr-2 py-0.5 cursor-pointer"
              aria-label="RA home — start new chat"
            >
              <RaLogo size="sm" />
              <span className="font-serif text-[1.15rem] font-medium tracking-tight text-[#1C1B18] dark:text-[#F2EFE9] whitespace-nowrap">
                RA
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] cursor-pointer"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-[18px] h-[18px]" />
            </button>
          </div>

          {/* Primary New Chat Action */}
          <div className="px-3 pb-2.5">
            <button
              type="button"
              onClick={handleNewChatClick}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-offset-[#141311] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" strokeWidth={2.25} />
              <span>{activeProject ? `New Chat in ${activeProject.name}` : 'New Chat'}</span>
            </button>
          </div>

          {/* Projects Section */}
          <div className="px-3 pb-2.5">
            <div className="flex items-center justify-between px-2 pb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8579] dark:text-[#7D786F]">
                Projects
              </span>
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B85A3A] dark:text-[#D47452] hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>New Project</span>
              </button>
            </div>

            <div className="space-y-0.5 max-h-40 overflow-y-auto">
              <button
                type="button"
                onClick={() => onSelectProject(null)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeProjectId === null
                    ? 'bg-[#E7E3DA] dark:bg-[#262420] text-[#1C1B18] dark:text-[#F2EFE9]'
                    : 'text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span className="truncate">All Chats</span>
                <span className="text-[10px] tabular-nums opacity-70">
                  {conversations.length}
                </span>
              </button>

              {projects.map((proj) => {
                const isSelected = activeProjectId === proj.id;
                const count = conversations.filter((c) => c.projectId === proj.id).length;
                return (
                  <div
                    key={proj.id}
                    onClick={() => onSelectProject(proj.id)}
                    className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E7E3DA] dark:bg-[#262420] text-[#1C1B18] dark:text-[#F2EFE9] font-medium'
                        : 'text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <FolderKanban className="w-3.5 h-3.5 shrink-0 text-[#B85A3A] dark:text-[#D47452]" />
                      <span className="truncate">{proj.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] tabular-nums opacity-70">{count}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditProject(proj);
                        }}
                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity"
                        title="Edit project"
                      >
                        <Settings className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Search Input */}
          <div className="px-3 pb-3">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#8A8579] dark:text-[#7D786F] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeProject ? `Search in ${activeProject.name}…` : 'Search chats…'}
                aria-label="Search conversations"
                className="w-full pl-9 pr-8 py-2 rounded-lg text-sm bg-[#FAF9F6] dark:bg-[#1E1D1A] border border-[#E6E2D8] dark:border-[#2E2C27] text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] dark:placeholder:text-[#736E66] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] transition-colors duration-150"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 p-1 rounded-md text-[#8A8579] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] transition-colors cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
            {grouped.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <MessageSquare
                  className="w-5 h-5 mx-auto mb-2 text-[#A59F93] dark:text-[#5B5750]"
                  aria-hidden="true"
                />
                <p className="text-xs text-[#666258] dark:text-[#8F897E]">
                  {searchQuery.trim()
                    ? 'No matching conversations'
                    : activeProject
                    ? `No chats in "${activeProject.name}" yet`
                    : 'Your recent conversations will appear here'}
                </p>
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.label}>
                  <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#8A8579] dark:text-[#7D786F] select-none">
                    {group.label}
                  </div>
                  <ul className="space-y-0.5">
                    {group.items.map((conv) => {
                      const isActive = conv.id === activeChatId;
                      const isEditing = editingId === conv.id;
                      const isConfirmingDelete = confirmDeleteId === conv.id;

                      return (
                        <li key={conv.id}>
                          {isEditing ? (
                            <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#24221F] border border-[#B85A3A] dark:border-[#D47452]">
                              <input
                                ref={editInputRef}
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename();
                                  if (e.key === 'Escape') cancelRename();
                                }}
                                aria-label="Rename conversation"
                                className="flex-1 min-w-0 bg-transparent text-sm text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={commitRename}
                                className="p-1 rounded text-[#16A34A] dark:text-[#4ADE80] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                aria-label="Save new title"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelRename}
                                className="p-1 rounded text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                aria-label="Cancel rename"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : isConfirmingDelete ? (
                            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#DC2626]/10 dark:bg-[#DC2626]/15 border border-[#DC2626]/30">
                              <span className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] truncate">
                                Delete chat?
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteChat(conv.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-0.5 rounded text-xs font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-0.5 rounded text-xs font-medium text-[#5A564D] dark:text-[#BDB7AC] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleSelect(conv.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleSelect(conv.id);
                                }
                              }}
                              role="button"
                              tabIndex={0}
                              className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] ${
                                isActive
                                  ? 'bg-[#E7E3DA] dark:bg-[#262420] text-[#1C1B18] dark:text-[#F2EFE9] font-medium'
                                  : 'text-[#4A463E] dark:text-[#BDB7AC] hover:bg-[#EAE7DF] dark:hover:bg-[#1F1E1B] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
                              }`}
                            >
                              <span className="truncate flex-1">{conv.title}</span>
                              <div
                                className={`flex items-center gap-0.5 shrink-0 transition-opacity duration-150 ${
                                  isActive
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => startRename(conv, e)}
                                  className="p-1.5 rounded-md text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                  aria-label={`Rename "${conv.title}"`}
                                  title="Rename"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingId(null);
                                    setConfirmDeleteId(conv.id);
                                  }}
                                  className="p-1.5 rounded-md text-[#666258] dark:text-[#A8A297] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                  aria-label={`Delete "${conv.title}"`}
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>

          {/* Sidebar Footer */}
          <div className="p-3 border-t border-[#E6E2D8] dark:border-[#292723] space-y-1">
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-[#4A463E] dark:text-[#BDB7AC] hover:bg-[#EAE7DF] dark:hover:bg-[#1F1E1B] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 shrink-0" />
                )}
                <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-[#4A463E] dark:text-[#BDB7AC] hover:bg-[#EAE7DF] dark:hover:bg-[#1F1E1B] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Settings className="w-4 h-4 shrink-0" />
                <span>Settings</span>
              </span>
              {hasSystemInstruction && (
                <span className="text-[11px] text-[#8A8579] dark:text-[#8F897E]">Custom prompt</span>
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
