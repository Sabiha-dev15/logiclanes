import { useMemo, useState } from 'react';
import { Check, Copy, Download, WrapText } from 'lucide-react';
import type { ProgrammingLanguage } from '../../shared/types';
import { LANGUAGE_MAP } from '../utils/languages';
import { highlightCodeLine } from '../utils/syntaxHighlight';

interface CodeBlockProps {
  code: string;
  language: ProgrammingLanguage;
  fileName?: string;
  highlightLine?: number;
  maxHeightClass?: string;
  showHeader?: boolean;
  label?: string;
}

export function CodeBlock({
  code,
  language,
  fileName,
  highlightLine,
  maxHeightClass = 'max-h-[540px]',
  showHeader = true,
  label,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [wrapped, setWrapped] = useState(false);

  const lines = useMemo(() => code.replace(/\r\n/g, '\n').split('\n'), [code]);
  const langMeta = LANGUAGE_MAP[language];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be restricted in some contexts
    }
  };

  const handleDownload = () => {
    const safeName = (fileName ?? 'solution')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName || 'solution'}.${langMeta?.extension ?? 'txt'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#0F1621] overflow-hidden">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 py-2.5 border-b border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#131A24]">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#475569] dark:text-[#94A3B8] min-w-0">
            <span className="font-medium text-[#111827] dark:text-[#E2E8F0] truncate">
              {label ?? `${langMeta?.label ?? language} source`}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline font-mono tabular-nums shrink-0">{lines.length} lines</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setWrapped((prev) => !prev)}
              title={wrapped ? 'Disable line wrapping' : 'Enable line wrapping'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                wrapped
                  ? 'bg-[#E2E8F0] text-[#0F172A] dark:bg-[#232E3E] dark:text-[#F1F5F9]'
                  : 'text-[#475569] hover:text-[#111827] hover:bg-[#ECEFF4] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736]'
              }`}
            >
              <WrapText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Wrap</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              title={`Download .${langMeta?.extension ?? 'txt'} file`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-[#475569] hover:text-[#111827] hover:bg-[#ECEFF4] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-[#475569] hover:text-[#111827] hover:bg-[#ECEFF4] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <div className={`overflow-auto ${maxHeightClass}`}>
        <table className="w-full border-collapse font-mono text-[13px] leading-[1.6]">
          <tbody>
            {lines.map((line, index) => {
              const lineNum = index + 1;
              const isHighlighted = highlightLine === lineNum;
              return (
                <tr
                  key={lineNum}
                  className={
                    isHighlighted
                      ? 'bg-[#EFF6FF] dark:bg-[#17253B] transition-colors'
                      : 'hover:bg-[#F8FAFC] dark:hover:bg-[#131C2A]'
                  }
                >
                  <td
                    className={`select-none text-right align-top pl-3 pr-3 py-0.5 w-11 tabular-nums text-[12px] border-r border-[#EEF1F5] dark:border-[#1D2736] ${
                      isHighlighted
                        ? 'text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                        : 'text-[#94A3B8] dark:text-[#5B6B82]'
                    }`}
                  >
                    {lineNum}
                  </td>
                  <td
                    className={`pl-4 pr-5 py-0.5 align-top text-[#1E293B] dark:text-[#E2E8F0] ${
                      wrapped ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
                    }`}
                  >
                    {highlightCodeLine(line, language)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
