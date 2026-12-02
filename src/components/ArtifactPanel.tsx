import React, { useState } from 'react';
import { Check, Code2, Copy, Download, Eye, X } from 'lucide-react';
import type { Artifact } from '../utils/artifacts';
import type { ThemeMode } from '../types/chat';

interface ArtifactPanelProps {
  artifact: Artifact;
  theme: ThemeMode;
  onClose: () => void;
}

export const ArtifactPanel: React.FC<ArtifactPanelProps> = ({ artifact, theme, onClose }) => {
  const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = artifact.code;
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

  const handleDownload = () => {
    const ext = artifact.type === 'svg' ? 'svg' : 'html';
    const mime = artifact.type === 'svg' ? 'image/svg+xml' : 'text/html';
    const blob = new Blob([artifact.code], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'artifact'}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="absolute inset-0 lg:static flex flex-col h-full w-full lg:w-[540px] xl:w-[620px] bg-[#FAF9F6] dark:bg-[#1C1B18] border-l border-[#ECE8DF] dark:border-[#2C2A25] shadow-xl z-30 lg:z-20 shrink-0">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between gap-3 border-b border-[#ECE8DF] dark:border-[#2C2A25] bg-[#FAF9F6]/95 dark:bg-[#1C1B18]/95">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#B85A3A]/10 dark:bg-[#D47452]/15 flex items-center justify-center shrink-0">
            <Code2 className="w-4 h-4 text-[#B85A3A] dark:text-[#D47452]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2EFE9] truncate">
              {artifact.title}
            </h2>
            <p className="text-[11px] text-[#8A8579] dark:text-[#8F897E] uppercase tracking-wider font-mono">
              {artifact.type.toUpperCase()} Artifact
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Segmented Preview/Code Toggle */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#EFECE5] dark:bg-[#282622] border border-[#E2DDD2] dark:border-[#36332D]">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
              }`}
              aria-label="Show live preview"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'code'
                  ? 'bg-white dark:bg-[#36332D] text-[#1C1B18] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9]'
              }`}
              aria-label="Show source code"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            title={copied ? 'Copied code' : 'Copy code'}
            aria-label="Copy code"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="p-1.5 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            title="Download file"
            aria-label="Download file"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] dark:text-[#A8A297] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            title="Close panel"
            aria-label="Close panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body Content */}
      <div className="flex-1 min-h-0 relative bg-white dark:bg-[#141312]">
        {activeTab === 'preview' ? (
          <iframe
            srcDoc={artifact.code}
            title={artifact.title}
            sandbox="allow-scripts allow-forms allow-modals allow-same-origin"
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <div className="w-full h-full overflow-auto p-4 font-mono text-[13px] leading-relaxed text-[#1C1B18] dark:text-[#E2DDD2] bg-[#FAF9F6] dark:bg-[#181716]">
            <pre className="whitespace-pre-wrap break-all">{artifact.code}</pre>
          </div>
        )}
      </div>
    </div>
  );
};
