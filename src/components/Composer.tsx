import { useState, type KeyboardEvent } from 'react';
import { ArrowRight, CircleHelp, Code2, Loader2 } from 'lucide-react';
import type { ProgrammingLanguage, SolutionStyle } from '../../shared/types';
import { LANGUAGES, SOLUTION_STYLES, STARTER_EXAMPLES } from '../utils/languages';

interface ComposerProps {
  language: ProgrammingLanguage;
  onLanguageChange: (lang: ProgrammingLanguage) => void;
  solutionCount: number;
  onSolutionCountChange: (count: number) => void;
  style: SolutionStyle;
  onStyleChange: (style: SolutionStyle) => void;
  onSubmit: (problem: string, overrideLang?: ProgrammingLanguage) => void;
  onOpenGuide: () => void;
  loading: boolean;
  error: string | null;
  initialProblem?: string;
}

export function Composer({
  language,
  onLanguageChange,
  solutionCount,
  onSolutionCountChange,
  style,
  onStyleChange,
  onSubmit,
  onOpenGuide,
  loading,
  error,
  initialProblem = '',
}: ComposerProps) {
  const [problem, setProblem] = useState(initialProblem);

  const selectedLang = LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0];

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !loading && problem.trim()) {
      e.preventDefault();
      onSubmit(problem);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-11">
      <div className="max-w-2xl mb-8">
        <h1 className="font-display text-[clamp(2rem,3.6vw,2.75rem)] font-semibold tracking-tight leading-[1.12] text-[#0F172A] dark:text-[#F8FAFC] text-balance">
          Compare multiple solutions in one chosen language
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Describe a problem or paste existing code. Get distinct approaches strictly in{' '}
          <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">
            {selectedLang.label}
          </span>
          , complete with explanations, time and space complexity, visual execution steps, and test
          cases.
        </p>
        <button
          type="button"
          onClick={onOpenGuide}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
        >
          <CircleHelp className="w-3.5 h-3.5" />
          <span>Take a quick tour of all features</span>
        </button>
      </div>

      <div className="bg-[#FFFFFF] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E4E7EC] dark:border-[#232E3E]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label
              htmlFor="problem-input"
              className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]"
            >
              Target language (every solution will use only {selectedLang.label})
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map((lang) => {
              const active = lang.id === language;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => onLanguageChange(lang.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB] dark:bg-[#3B82F6] dark:border-[#3B82F6]'
                      : 'bg-[#F8F9FB] text-[#334155] border-[#E4E7EC] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] dark:bg-[#0C1118] dark:text-[#CBD5E1] dark:border-[#232E3E] dark:hover:border-[#334155]'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <textarea
            id="problem-input"
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={6}
            placeholder={`Describe your coding problem or paste ${selectedLang.label} code to explore alternative solutions...\n\nExample: Given an array of integers and a target sum, return the indices of two numbers that add up to the target.`}
            className="w-full resize-y min-h-[150px] bg-transparent text-[14px] leading-relaxed text-[#111827] dark:text-[#F1F5F9] placeholder-[#94A3B8] dark:placeholder-[#5B6B82] focus:outline-none"
          />
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0F1621] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Solutions</span>
              <div className="flex items-center p-0.5 bg-[#E9EDF2] dark:bg-[#192332] rounded-md">
                {[2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onSolutionCountChange(count)}
                    className={`px-2.5 py-1 text-xs font-medium tabular-nums rounded transition-colors cursor-pointer ${
                      solutionCount === count
                        ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#2A374C] dark:text-[#F8FAFC]'
                        : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="style-select"
                className="text-xs text-[#64748B] dark:text-[#94A3B8]"
              >
                Focus
              </label>
              <select
                id="style-select"
                value={style}
                onChange={(e) => onStyleChange(e.target.value as SolutionStyle)}
                className="text-xs font-medium bg-[#FFFFFF] dark:bg-[#131A24] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md px-2.5 py-1.5 text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              >
                {SOLUTION_STYLES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={loading || problem.trim().length < 4}
            onClick={() => onSubmit(problem)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating {selectedLang.label} solutions</span>
              </>
            ) : (
              <>
                <span>Generate solutions</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 px-4 py-3 text-sm rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#5C2629] dark:bg-[#2A1517] dark:text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      <section className="mt-10">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Start from a classic problem
          </h2>
          <span className="text-xs text-[#64748B] dark:text-[#8292A8]">
            Runs immediately in its paired language
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {STARTER_EXAMPLES.map((example) => {
            const langLabel =
              LANGUAGES.find((l) => l.id === example.language)?.label ?? example.language;
            return (
              <button
                key={example.title}
                type="button"
                disabled={loading}
                onClick={() => {
                  setProblem(example.prompt);
                  onLanguageChange(example.language);
                  onSubmit(example.prompt, example.language);
                }}
                className="group text-left p-4 rounded-lg border border-[#E4E7EC] dark:border-[#232E3E] bg-[#FFFFFF] dark:bg-[#131A24] hover:border-[#93C5FD] dark:hover:border-[#3B82F6]/60 transition-colors cursor-pointer disabled:opacity-60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#8292A8] mb-1.5">
                    <span>{langLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{example.category}</span>
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#111827] dark:text-[#F1F5F9] group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                    {example.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                    {example.prompt}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    Solve in {langLabel}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
