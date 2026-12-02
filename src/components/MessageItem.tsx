import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Eye,
  FileCode2,
  Globe,
  Pencil,
  RotateCcw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { Attachment, ChatMessage, ThemeMode } from '../types/chat';
import type { Artifact } from '../utils/artifacts';
import { extractArtifacts } from '../utils/artifacts';
import { getModelOption } from '../constants/models';
import { formatFileSize } from '../utils/storage';
import { MarkdownRenderer } from './MarkdownRenderer';
import { RaLogo } from './RaLogo';

interface MessageItemProps {
  message: ChatMessage;
  theme: ThemeMode;
  isStreaming: boolean;
  isDisabled: boolean;
  onEditResend: (messageId: string, newContent: string) => void;
  onRegenerate: (messageId: string) => void;
  onPreviewImage: (attachment: Attachment) => void;
  onOpenArtifact: (artifact: Artifact) => void;
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  theme,
  isStreaming,
  isDisabled,
  onEditResend,
  onRegenerate,
  onPreviewImage,
  onOpenArtifact,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  const cleanMarkdownForSpeech = (content: string): string => {
    return content
      .replace(/```[\s\S]*?```/g, ' code block omitted ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/#+\s+/g, '')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
      .replace(/[*_~`]/g, '');
  };

  const handleToggleSpeak = () => {
    if (!('speechSynthesis' in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = cleanMarkdownForSpeech(message.content);
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'en-IN';
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window && isSpeaking) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking]);

  useEffect(() => {
    if (isEditing && editTextareaRef.current) {
      const el = editTextareaRef.current;
      el.focus();
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [isEditing]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = message.content;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleStartEdit = () => {
    setDraft(message.content);
    setIsEditing(true);
  };

  const handleSubmitEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed && (!message.attachments || message.attachments.length === 0)) {
      return;
    }
    setIsEditing(false);
    onEditResend(message.id, trimmed);
  };

  const handleCancelEdit = () => {
    setDraft(message.content);
    setIsEditing(false);
  };

  if (message.role === 'user') {
    const images = message.attachments?.filter((a) => a.kind === 'image' && a.data) ?? [];
    const files = message.attachments?.filter((a) => a.kind === 'text') ?? [];

    return (
      <div className="group flex flex-col items-end">
        {isEditing ? (
          <div className="w-full max-w-2xl rounded-2xl bg-[#FFFFFF] dark:bg-[#24221F] border border-[#B85A3A] dark:border-[#D47452] p-3.5">
            <textarea
              ref={editTextareaRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 260)}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmitEdit();
                } else if (e.key === 'Escape') {
                  handleCancelEdit();
                }
              }}
              rows={2}
              aria-label="Edit your message"
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[#1C1B18] dark:text-[#F2EFE9] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-[#ECE8DF] dark:border-[#33302B]">
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleSubmitEdit}
                disabled={!draft.trim() && (!message.attachments || message.attachments.length === 0)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#B85A3A] hover:bg-[#A04B2E] dark:bg-[#D47452] dark:hover:bg-[#E08362] text-white dark:text-[#1A1917] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Save &amp; Send</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl bg-[#EFECE5] dark:bg-[#262420] border border-[#E5E0D6] dark:border-[#34312C] px-4 py-3 text-[#1C1B18] dark:text-[#F2EFE9]">
              {/* Attached Images */}
              {images.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {images.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => onPreviewImage(img)}
                      className="block rounded-xl overflow-hidden border border-black/10 dark:border-white/10 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] cursor-pointer"
                      aria-label={`View image ${img.name}`}
                    >
                      <img
                        src={img.data}
                        alt={img.name}
                        referrerPolicy="no-referrer"
                        className="max-h-48 max-w-[220px] object-cover block"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Attached Code/Text Files */}
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#1C1B18] border border-[#DFDAD0] dark:border-[#36332D] text-xs"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-[#B85A3A] dark:text-[#D47452] shrink-0" />
                      <span className="font-medium text-[#1C1B18] dark:text-[#F2EFE9] max-w-[160px] truncate">
                        {file.name}
                      </span>
                      <span className="text-[#8A8579] dark:text-[#8F897E] font-mono tabular-nums">
                        {formatFileSize(file.size)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Message Text */}
              {message.content && (
                <p className="text-[15px] leading-[1.65] whitespace-pre-wrap break-words">
                  {message.content}
                </p>
              )}
            </div>

            {/* User Action Bar: Edit & Resend */}
            {!isDisabled && (
              <div className="mt-1.5 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] whitespace-nowrap cursor-pointer"
                  aria-label="Edit and resend message"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Model (RA) message
  const modelLabel = message.model ? getModelOption(message.model).name : 'RA';

  return (
    <div className="flex items-start gap-3.5">
      <div className="pt-0.5 shrink-0">
        <RaLogo size="xs" />
      </div>

      <div className="flex-1 min-w-0">
        {/* Quiet unboxed author + model label */}
        <div className="flex items-center gap-2 mb-1.5 text-xs text-[#666258] dark:text-[#A8A297]">
          <span className="font-semibold text-[#1C1B18] dark:text-[#F2EFE9]">RA</span>
          {message.model && (
            <>
              <span aria-hidden="true">·</span>
              <span>{modelLabel}</span>
            </>
          )}
        </div>

        {/* Error Display */}
        {message.error ? (
          <div
            role="alert"
            className="rounded-xl p-4 bg-[#DC2626]/8 dark:bg-[#DC2626]/12 border border-[#DC2626]/25 text-sm text-[#991B1B] dark:text-[#FCA5A5]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626] dark:text-[#F87171]" />
              <div className="flex-1 min-w-0">
                <p className="font-medium leading-snug">Unable to complete response</p>
                <p className="mt-1 text-[13px] leading-relaxed opacity-90">{message.error}</p>
                {!isDisabled && (
                  <button
                    type="button"
                    onClick={() => onRegenerate(message.id)}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#DC2626] hover:bg-[#B91C1C] text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Try again</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Content or Initial Thinking Caret */}
            {message.content ? (
              <div>
                <MarkdownRenderer content={message.content} theme={theme} />
                {isStreaming && (
                  <span
                    aria-label="Generating response"
                    className="inline-block w-2 h-4 ml-0.5 align-middle rounded-[2px] bg-[#B85A3A] dark:bg-[#D47452] ra-streaming-caret"
                  />
                )}
              </div>
            ) : isStreaming ? (
              <div className="flex items-center gap-2 py-1 text-sm text-[#8A8579] dark:text-[#8F897E]">
                <span className="inline-block w-2 h-4 rounded-[2px] bg-[#B85A3A] dark:bg-[#D47452] ra-streaming-caret" />
                <span>Thinking…</span>
              </div>
            ) : (
              <p className="text-sm italic text-[#8A8579] dark:text-[#8F897E]">
                Generation stopped before any text was returned.
              </p>
            )}

            {/* Artifact Cards */}
            {(() => {
              const artifacts = extractArtifacts(message.content);
              if (artifacts.length === 0) return null;
              return (
                <div className="my-3 space-y-2">
                  {artifacts.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => onOpenArtifact(art)}
                      className="w-full flex items-center justify-between p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#22201D] border border-[#E5E0D6] dark:border-[#36332D] hover:border-[#B85A3A] dark:hover:border-[#D47452] transition-all group text-left cursor-pointer shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#B85A3A]/10 dark:bg-[#D47452]/15 flex items-center justify-center shrink-0 group-hover:bg-[#B85A3A] group-hover:text-white transition-colors">
                          <Code2 className="w-4 h-4 text-[#B85A3A] dark:text-[#D47452] group-hover:text-white" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9] truncate">
                            {art.title}
                          </h4>
                          <p className="text-xs text-[#666258] dark:text-[#A8A297] flex items-center gap-1.5 mt-0.5">
                            <span className="uppercase tracking-wider font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">
                              {art.type}
                            </span>
                            <span>Click to open live preview</span>
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 pl-2 text-[#B85A3A] dark:text-[#D47452] opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                        <Eye className="w-4 h-4" />
                      </div>
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Web Search Sources Pill List */}
            {message.sources && message.sources.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[#ECE8DF] dark:border-[#2C2A25]">
                <span className="text-[11.5px] font-medium text-[#8A8579] dark:text-[#8F897E]">Sources:</span>
                {message.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F5F3EE] dark:bg-[#252320] border border-[#E2DDD2] dark:border-[#36332D] text-[#4A463E] dark:text-[#CFC9BE] hover:text-[#B85A3A] dark:hover:text-[#D47452] hover:border-[#B85A3A]/40 transition-colors truncate max-w-[220px]"
                    title={src.title}
                  >
                    <Globe className="w-3 h-3 shrink-0 text-[#8A8579]" />
                    <span className="truncate">{src.title}</span>
                  </a>
                ))}
              </div>
            )}

            {/* Action Buttons Under AI Message */}
            {!isStreaming && (
              <div className="mt-2.5 flex items-center gap-1">
                {message.content && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] whitespace-nowrap cursor-pointer"
                    aria-label={copied ? 'Response copied' : 'Copy response'}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}

                {message.content && 'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors duration-150 cursor-pointer"
                    aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud response'}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current text-[#B85A3A]" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  disabled={isDisabled}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] whitespace-nowrap cursor-pointer"
                  aria-label="Regenerate response"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
