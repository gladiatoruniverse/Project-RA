import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy } from 'lucide-react';
import type { ThemeMode } from '../types/chat';

interface MarkdownRendererProps {
  content: string;
  theme: ThemeMode;
}

interface CodeBlockProps {
  language: string;
  code: string;
  theme: ThemeMode;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code, theme }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy method
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const displayLang = language || 'text';

  return (
    <div className="my-4 rounded-xl overflow-hidden border border-[#E6E2D8] dark:border-[#33302B] bg-[#F5F3EE] dark:bg-[#1E1D1A]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#E6E2D8] dark:border-[#33302B] bg-[#EFECE5] dark:bg-[#252320]">
        <span className="font-mono text-xs text-[#666258] dark:text-[#A8A297] lowercase select-none">
          {displayLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-[#5A564D] dark:text-[#BDB7AC] hover:text-[#1C1B18] dark:hover:text-[#F2EFE9] hover:bg-black/5 dark:hover:bg-white/5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={copied ? 'Code copied' : `Copy ${displayLang} code`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto text-[13.5px] leading-[1.6]">
        <SyntaxHighlighter
          language={language || 'text'}
          style={theme === 'dark' ? oneDark : oneLight}
          PreTag="div"
          customStyle={{
            margin: 0,
            padding: '1rem 1.125rem',
            background: 'transparent',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.84rem',
            lineHeight: 1.62,
          }}
          codeTagProps={{
            style: {
              fontFamily: 'var(--font-mono)',
              background: 'transparent',
            },
          }}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(({ content, theme }) => {
  return (
    <div className="ra-prose text-[#1C1B18] dark:text-[#F2EFE9]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-([\w-+#.]+)/.exec(className || '');
            const rawCode = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || rawCode.includes('\n');

            if (isBlock) {
              return (
                <CodeBlock
                  language={match ? match[1] : ''}
                  code={rawCode}
                  theme={theme}
                />
              );
            }

            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          pre({ children }) {
            // CodeBlock already renders its own styled container
            return <>{children}</>;
          },
          table({ children }) {
            return (
              <div className="my-4 overflow-x-auto rounded-xl border border-[#E6E2D8] dark:border-[#33302B]">
                <table>{children}</table>
              </div>
            );
          },
          a({ href, children }) {
            const safeHref =
              href && /^(https?:\/\/|mailto:|#)/i.test(href) ? href : undefined;
            return (
              <a href={safeHref} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});

MarkdownRenderer.displayName = 'MarkdownRenderer';
