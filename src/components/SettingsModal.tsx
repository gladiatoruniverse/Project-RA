import React, { useEffect, useState } from 'react';
import { Check, Download, Moon, Sun, Trash2, X } from 'lucide-react';
import type { ModelId, ThemeMode, WorkspaceSettings } from '../types/chat';
import { MODEL_OPTIONS, SYSTEM_INSTRUCTION_PRESETS } from '../constants/models';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: WorkspaceSettings;
  onSaveSettings: (next: WorkspaceSettings) => void;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  conversationCount: number;
  onExportChats: () => void;
  onClearAllChats: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  theme,
  onSetTheme,
  conversationCount,
  onExportChats,
  onClearAllChats,
}) => {
  const [systemInstruction, setSystemInstruction] = useState(settings.systemInstruction);
  const [defaultModel, setDefaultModel] = useState<ModelId>(settings.defaultModel);
  const [confirmClear, setConfirmClear] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSystemInstruction(settings.systemInstruction);
      setDefaultModel(settings.defaultModel);
      setConfirmClear(false);
      setSavedNotice(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      systemInstruction: systemInstruction.trim(),
      defaultModel,
    });
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-[#FAF9F6] dark:bg-[#1E1D1A] border border-[#E6E2D8] dark:border-[#33302B] shadow-[0_20px_50px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6E2D8] dark:border-[#2E2C27]">
          <div>
            <h2
              id="settings-modal-title"
              className="font-serif text-xl font-medium text-[#1C1B18] dark:text-[#F2EFE9]"
            >
              Workspace Settings
            </h2>
            <p className="text-xs text-[#666258] dark:text-[#A8A297] mt-0.5">
              Preferences are stored locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Custom System Instructions */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <label
                htmlFor="ra-system-instructions"
                className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9]"
              >
                Custom System Instructions
              </label>
              <span className="text-xs font-mono tabular-nums text-[#8A8579] dark:text-[#8F897E]">
                {systemInstruction.length} chars
              </span>
            </div>
            <p className="text-xs text-[#666258] dark:text-[#A8A297] mb-2.5 leading-relaxed">
              Guide how RA responds across all conversations — tone, expertise level, formatting rules, or domain context.
            </p>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {SYSTEM_INSTRUCTION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSystemInstruction(preset.instruction)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#EFECE5] dark:bg-[#2A2824] text-[#4A463E] dark:text-[#CFC9BE] hover:bg-[#E5E0D6] dark:hover:bg-[#35322D] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
              {systemInstruction && (
                <button
                  type="button"
                  onClick={() => setSystemInstruction('')}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#8A8579] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <textarea
              id="ra-system-instructions"
              value={systemInstruction}
              onChange={(e) => setSystemInstruction(e.target.value)}
              rows={5}
              placeholder="Example: Respond concisely with concrete TypeScript examples and explain trade-offs briefly."
              className="w-full rounded-xl bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-3 text-sm leading-relaxed text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] dark:placeholder:text-[#736E66] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452] resize-y"
            />
          </div>

          {/* Default Model */}
          <div>
            <label
              htmlFor="ra-default-model"
              className="block text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1.5"
            >
              Default Model for New Chats
            </label>
            <select
              id="ra-default-model"
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value as ModelId)}
              className="w-full rounded-xl bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#36332D] px-3.5 py-2.5 text-sm text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none focus:border-[#B85A3A] dark:focus:border-[#D47452]"
            >
              {MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.description}
                </option>
              ))}
            </select>
          </div>

          {/* Appearance */}
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#ECE8DF] dark:border-[#2C2A25]">
            <div className="pt-4">
              <div className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9]">
                Appearance
              </div>
              <div className="text-xs text-[#666258] dark:text-[#A8A297]">
                Switch between warm light and dark themes
              </div>
            </div>
            <div className="pt-4 inline-flex items-center p-1 rounded-xl bg-[#EFECE5] dark:bg-[#262420] border border-[#E5E0D6] dark:border-[#33302B]">
              <button
                type="button"
                onClick={() => onSetTheme('light')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  theme === 'light'
                    ? 'bg-[#FFFFFF] text-[#1C1B18] shadow-xs'
                    : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onSetTheme('dark')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#36332D] text-[#F2EFE9] shadow-xs'
                    : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Local Data Controls */}
          <div className="pt-4 border-t border-[#ECE8DF] dark:border-[#2C2A25]">
            <div className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9] mb-1">
              Local Chat History
            </div>
            <p className="text-xs text-[#666258] dark:text-[#A8A297] mb-3 tabular-nums">
              {conversationCount} {conversationCount === 1 ? 'conversation' : 'conversations'} stored locally in this browser.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportChats}
                disabled={conversationCount === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#FFFFFF] dark:bg-[#262420] border border-[#DFDAD0] dark:border-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] hover:bg-[#F3F1EC] dark:hover:bg-[#2E2B26] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={conversationCount === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[#DC2626]/30 text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#DC2626]/10 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all chats</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30">
                  <span className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                    Confirm delete all?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllChats();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
                  >
                    Yes, clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2 py-1 rounded-lg text-xs font-medium text-[#5A564D] dark:text-[#BDB7AC] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#ECE8DF] dark:border-[#2C2A25]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/6 transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] transition-colors whitespace-nowrap cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
