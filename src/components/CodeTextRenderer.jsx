import React from 'react';

function renderInlineFormatting(text, keyPrefix) {
  // Divide trechos com `código` e **negrito**
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[0.88em] text-blue-700 dark:bg-slate-800 dark:text-sky-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${idx}`}>{token}</React.Fragment>;
  });
}

export function CodeTextRenderer({ content }) {
  if (!content) return null;

  // Separa blocos cercados ```lang ... ```
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={`code-${segIdx}`}
              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-slate-100 shadow-sm dark:border-slate-700/80"
            >
              {lang && (
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  <span>{lang}</span>
                </div>
              )}
              <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed">
                <code>{code.replace(/\n$/, '')}</code>
              </pre>
            </div>
          );
        }

        const paragraphs = segment.split(/\n{2,}/);
        return paragraphs.map((para, pIdx) => {
          const trimmed = para.trim();
          if (!trimmed) return null;

          const lines = trimmed.split('\n');
          const isBulletList = lines.every((line) => line.trim().startsWith('- '));

          if (isBulletList) {
            return (
              <ul key={`list-${segIdx}-${pIdx}`} className="list-disc space-y-1.5 pl-5">
                {lines.map((line, lIdx) => (
                  <li key={`li-${segIdx}-${pIdx}-${lIdx}`}>
                    {renderInlineFormatting(line.trim().slice(2), `li-${segIdx}-${pIdx}-${lIdx}`)}
                  </li>
                ))}
              </ul>
            );
          }

          return (
            <p key={`p-${segIdx}-${pIdx}`} className="whitespace-pre-line">
              {renderInlineFormatting(trimmed, `p-${segIdx}-${pIdx}`)}
            </p>
          );
        });
      })}
    </div>
  );
}
