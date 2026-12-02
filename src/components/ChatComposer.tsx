import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  FileCode2,
  Globe,
  Mic,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import type { Attachment, ModelId } from '../types/chat';
import { MODEL_OPTIONS, getModelOption } from '../constants/models';
import { ACCEPTED_FILE_TYPES, processSelectedFiles } from '../utils/files';
import { formatFileSize } from '../utils/storage';

interface ChatComposerProps {
  selectedModel: ModelId;
  onSelectModel: (model: ModelId) => void;
  useWebSearch: boolean;
  onToggleWebSearch: () => void;
  isStreaming: boolean;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  selectedModel,
  onSelectModel,
  useWebSearch,
  onToggleWebSearch,
  isStreaming,
  onSend,
  onStop,
}) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const textRef = useRef(text);
  textRef.current = text;

  const baseInputRef = useRef('');
  const finalTranscriptRef = useRef('');
  const isListeningRef = useRef(false);

  const currentModel = getModelOption(selectedModel);

  const toggleVoiceRecording = () => {
    setSpeechError(null);
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      setSpeechError('Speech recognition is not supported in your browser.');
      return;
    }

    if (isListeningRef.current || isRecording) {
      isListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsRecording(false);
      return;
    }

    try {
      baseInputRef.current = textRef.current;
      finalTranscriptRef.current = '';
      isListeningRef.current = true;

      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          if (res.isFinal) {
            finalTranscriptRef.current = finalTranscriptRef.current
              ? `${finalTranscriptRef.current} ${res[0].transcript}`
              : res[0].transcript;
          } else {
            interimTranscript += res[0].transcript;
          }
        }
        const combined = [
          baseInputRef.current,
          finalTranscriptRef.current,
          interimTranscript,
        ]
          .filter(Boolean)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        setText(combined);
      };

      recognition.onerror = (err: any) => {
        const errType = err?.error || 'unknown';
        if (errType === 'aborted' || errType === 'no-speech') {
          return;
        }

        console.error('Speech recognition error:', errType, err);
        isListeningRef.current = false;
        setIsRecording(false);
        let msg = 'Speech recognition encountered an error.';
        if (errType === 'not-allowed' || errType === 'permission-denied') {
          msg = 'Microphone permission denied. Please allow microphone access in your browser settings.';
        } else if (errType === 'network') {
          msg = 'Network error occurred during speech recognition.';
        } else if (errType === 'audio-capture') {
          msg = 'No microphone was found or audio capture failed.';
        }
        setSpeechError(msg);
      };

      recognition.onend = () => {
        if (isListeningRef.current) {
          baseInputRef.current = textRef.current;
          finalTranscriptRef.current = '';
          try {
            recognition.start();
            return;
          } catch {
            isListeningRef.current = false;
          }
        }
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      isListeningRef.current = false;
      setIsRecording(false);
      setSpeechError('Failed to start voice input. Please check microphone permissions.');
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  // Close model dropdown on outside click or Escape
  useEffect(() => {
    if (!modelMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [modelMenuOpen]);

  const handleFilesAdded = async (files: FileList | File[]) => {
    setFileError(null);
    const { attachments: added, errors } = await processSelectedFiles(files, attachments.length);
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
    if (errors.length > 0) {
      setFileError(errors[0]);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await handleFilesAdded(e.target.files);
    }
    e.target.value = '';
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      await handleFilesAdded(imageFiles);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      await handleFilesAdded(e.dataTransfer.files);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setFileError(null);
  };

  const canSend = !isStreaming && (text.trim().length > 0 || attachments.length > 0);

  const handleSubmit = () => {
    if (!canSend) return;
    const trimmed = text.trim();
    const toSend = attachments;
    setText('');
    setAttachments([]);
    setFileError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    onSend(trimmed, toSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="w-full px-3 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-[#FAF9F6] via-[#FAF9F6] to-[#FAF9F6]/0 dark:from-[#1A1917] dark:via-[#1A1917] dark:to-[#1A1917]/0">
      <div className="max-w-3xl mx-auto">
        {/* File Validation Notice */}
        {fileError && (
          <div
            role="status"
            className="mb-2 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{fileError}</span>
            </span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              aria-label="Dismiss attachment warning"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Speech Error Warning Toast */}
        {speechError && (
          <div
            role="status"
            className="mb-2 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{speechError}</span>
            </span>
            <button
              type="button"
              onClick={() => setSpeechError(null)}
              className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              aria-label="Dismiss speech warning"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Composer Card */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative rounded-2xl bg-[#FFFFFF] dark:bg-[#23211E] border transition-colors duration-150 ${
            isDragging
              ? 'border-[#B85A3A] dark:border-[#D47452] ring-2 ring-[#B85A3A]/20 dark:ring-[#D47452]/20'
              : 'border-[#DFDAD0] dark:border-[#36332D] focus-within:border-[#B85A3A] dark:focus-within:border-[#D47452] shadow-[0_2px_12px_rgba(28,27,24,0.04)] dark:shadow-[0_2px_16px_rgba(0,0,0,0.22)]'
          }`}
        >
          {/* Attachment Previews */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-3.5 pt-3.5 pb-1">
              {attachments.map((att) =>
                att.kind === 'image' ? (
                  <div
                    key={att.id}
                    className="relative group rounded-xl overflow-hidden border border-[#E6E2D8] dark:border-[#3A3731] bg-[#FAF9F6] dark:bg-[#1A1917] w-16 h-16 shrink-0"
                  >
                    <img
                      src={att.data}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-[#F5F3EE] dark:bg-[#1B1A17] border border-[#E6E2D8] dark:border-[#36332D] text-xs max-w-[220px]"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-[#B85A3A] dark:text-[#D47452] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[#1C1B18] dark:text-[#F2EFE9] truncate">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-[#8A8579] dark:text-[#8F897E] font-mono tabular-nums">
                        {formatFileSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="p-1 rounded-md text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              )}
            </div>
          )}

          {/* Auto-expanding Textarea */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Message RA…"
            rows={1}
            aria-label="Message input"
            className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-[#1C1B18] dark:text-[#F2EFE9] placeholder:text-[#8A8579] dark:placeholder:text-[#7A756C] focus:outline-none max-h-[200px] overflow-y-auto"
          />

          {/* Bottom Controls Row */}
          <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_FILE_TYPES}
                onChange={handleFileInputChange}
                className="hidden"
                aria-hidden="true"
              />

              {/* Attach Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] shrink-0 cursor-pointer"
                aria-label="Attach images or text/code files"
                title="Attach images or code/text files"
              >
                <Paperclip className="w-[18px] h-[18px]" />
              </button>

              {/* Voice Input Mic Button */}
              {((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && (
                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  disabled={isStreaming}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors duration-150 cursor-pointer ${
                    isRecording
                      ? 'bg-[#B85A3A] text-white animate-pulse shadow-sm'
                      : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6'
                  }`}
                  title={isRecording ? 'Listening... Click to stop' : 'Voice input (Speech-to-text)'}
                  aria-label="Voice input"
                >
                  <Mic className={`w-[18px] h-[18px] ${isRecording ? 'animate-bounce' : ''}`} />
                </button>
              )}

              {/* Model Selector Dropdown */}
              <div ref={dropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setModelMenuOpen((prev) => !prev)}
                  disabled={isStreaming}
                  aria-haspopup="listbox"
                  aria-expanded={modelMenuOpen}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium text-[#4A463E] dark:text-[#CFC9BE] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-45 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] whitespace-nowrap cursor-pointer"
                >
                  <span className="hidden sm:inline">{currentModel.name}</span>
                  <span className="sm:hidden">{currentModel.shortName}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#8A8579] transition-transform duration-150 ${
                      modelMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {modelMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Select Gemini model"
                    className="absolute bottom-full left-0 mb-2 w-72 rounded-2xl bg-[#FFFFFF] dark:bg-[#24221F] border border-[#E6E2D8] dark:border-[#36332D] shadow-[0_10px_30px_rgba(28,27,24,0.12)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-1.5 z-50"
                  >
                    {MODEL_OPTIONS.map((option) => {
                      const active = option.id === selectedModel;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            onSelectModel(option.id);
                            setModelMenuOpen(false);
                          }}
                          className={`w-full text-left flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-xl transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'bg-[#F3F1EC] dark:bg-[#2F2C27] text-[#1C1B18] dark:text-[#F2EFE9]'
                              : 'text-[#4A463E] dark:text-[#CFC9BE] hover:bg-[#FAF9F6] dark:hover:bg-[#2A2824]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold leading-snug">
                              {option.name}
                            </div>
                            <div className="text-xs text-[#666258] dark:text-[#9A948A] mt-0.5 leading-snug">
                              {option.description}
                            </div>
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-[#B85A3A] dark:text-[#D47452] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Web Search Toggle Pill */}
              <button
                type="button"
                onClick={onToggleWebSearch}
                disabled={isStreaming}
                aria-pressed={useWebSearch}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] whitespace-nowrap cursor-pointer ${
                  useWebSearch
                    ? 'bg-[#B85A3A]/15 text-[#B85A3A] dark:bg-[#D47452]/20 dark:text-[#E08362] border border-[#B85A3A]/30 dark:border-[#D47452]/30'
                    : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6'
                }`}
                title={useWebSearch ? 'Web search enabled' : 'Enable live web search'}
              >
                <Globe className={`w-3.5 h-3.5 ${useWebSearch ? 'text-[#B85A3A] dark:text-[#E08362]' : ''}`} />
                <span className="hidden sm:inline">Web Search</span>
              </button>
            </div>

            {/* Send / Stop Generation Button */}
            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#1C1B18] hover:bg-[#33312C] dark:bg-[#F2EFE9] dark:hover:bg-[#E0DCD3] text-[#FAF9F6] dark:text-[#1A1917] text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="Stop generation"
                title="Stop generation"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] disabled:bg-[#E6E2D8] disabled:text-[#A59F93] dark:disabled:bg-[#302E29] dark:disabled:text-[#666159] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-offset-[#23211E] shrink-0 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Send message"
                title="Send message (Enter)"
              >
                <ArrowUp className="w-[18px] h-[18px]" strokeWidth={2.25} />
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 text-center text-[11.5px] text-[#8A8579] dark:text-[#7A756C]">
          Enter to send · Shift + Enter for new line · Saved locally in this browser
        </p>
      </div>
    </div>
  );
};
