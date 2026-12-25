import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Download, Menu, Share2 } from 'lucide-react';
import type {
  ExecutionTrace,
  ProgrammingLanguage,
  SolutionQAItem,
  SolutionStyle,
  SolveResult,
  TestCaseItem,
} from '../shared/types';
import { BrandLogo } from './components/BrandLogo';
import { CompareView } from './components/CompareView';
import { Composer } from './components/Composer';
import { ExecutionFlowView } from './components/ExecutionFlowView';
import { FeatureGuideModal } from './components/FeatureGuideModal';
import { Sidebar } from './components/Sidebar';
import { SolutionsView } from './components/SolutionsView';
import { TermsModal } from './components/TermsModal';
import { TestCasesView } from './components/TestCasesView';
import { fetchApiJson } from './utils/api';
import { buildMarkdownReport } from './utils/complexity';
import { LANGUAGE_MAP, LANGUAGES } from './utils/languages';

type ActiveTab = 'solutions' | 'flow' | 'tests' | 'compare';

const STORAGE_KEY = 'codebranch_history_v1';
const THEME_KEY = 'codebranch_theme_v1';

function getProblemGroupKey(prompt: string, explicitKey?: string): string {
  return explicitKey || prompt.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 140);
}

function encodeShareHash(result: SolveResult): string {
  const json = JSON.stringify(result);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return encodeURIComponent(btoa(binary));
}

function decodeShareHash(hash: string): SolveResult | null {
  try {
    if (!hash.startsWith('#share=')) return null;
    const encoded = decodeURIComponent(hash.slice('#share='.length));
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SolveResult;
    if (
      parsed &&
      typeof parsed.problemTitle === 'string' &&
      Array.isArray(parsed.solutions) &&
      parsed.solutions.length > 0
    ) {
      return {
        ...parsed,
        id: `shared-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function loadInitialHistory(): SolveResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SolveResult[]) : [];
  } catch {
    return [];
  }
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [history, setHistory] = useState<SolveResult[]>(loadInitialHistory);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('solutions');
  const [activeSolutionId, setActiveSolutionId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  // Composer controls
  const [language, setLanguage] = useState<ProgrammingLanguage>('java');
  const [solutionCount, setSolutionCount] = useState<number>(3);
  const [style, setStyle] = useState<SolutionStyle>('balanced');
  const [loading, setLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [composerSeed, setComposerSeed] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const activeResult = history.find((item) => item.id === activeId) ?? null;

  // Elapsed timer while generating solutions
  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [loading]);

  // Abort in-flight solve request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Import shared program from URL hash if present
  useEffect(() => {
    const shared = decodeShareHash(window.location.hash);
    if (shared) {
      setHistory((prev) => [shared, ...prev]);
      setActiveId(shared.id);
      setActiveSolutionId(shared.solutions[0]?.id ?? '');
      setLanguage(shared.language);
      setActiveTab('solutions');
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  // Apply Tailwind dark class cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist library history
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // ignore quota errors
    }
  }, [history]);

  // Ensure activeSolutionId stays valid when switching active program
  useEffect(() => {
    if (activeResult && activeResult.solutions.length > 0) {
      const exists = activeResult.solutions.some((s) => s.id === activeSolutionId);
      if (!exists) {
        setActiveSolutionId(activeResult.solutions[0].id);
      }
    }
  }, [activeResult, activeSolutionId]);

  // Languages already cached in history for the current problem
  const cachedLanguages = useMemo(() => {
    if (!activeResult) return new Set<ProgrammingLanguage>();
    const groupKey = getProblemGroupKey(activeResult.problemPrompt, activeResult.groupKey);
    const set = new Set<ProgrammingLanguage>();
    for (const item of history) {
      if (getProblemGroupKey(item.problemPrompt, item.groupKey) === groupKey) {
        set.add(item.language);
      }
    }
    return set;
  }, [activeResult, history]);

  const handleSolve = async (
    problem: string,
    overrideLang?: ProgrammingLanguage,
    explicitGroupKey?: string,
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const targetLang = overrideLang ?? language;
    const keepCurrentOnError = Boolean(activeResult);
    setLoading(true);
    setError(null);
    setShareError(null);
    setComposerSeed(problem);
    setLanguage(targetLang);

    try {
      const solved = await fetchApiJson<SolveResult>('/api/solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          problem,
          language: targetLang,
          solutionCount,
          style,
        }),
      });

      if (controller.signal.aborted) return;

      const stamped: SolveResult = {
        ...solved,
        groupKey: getProblemGroupKey(problem, explicitGroupKey),
      };

      setHistory((prev) => [stamped, ...prev]);
      setActiveId(stamped.id);
      setActiveSolutionId(stamped.solutions[0]?.id ?? '');
      setActiveTab('solutions');
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(msg);
      if (!keepCurrentOnError) {
        setActiveId(null);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleCancelSolve = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  // One-click language switching directly on the solved problem view
  const handleSwitchLanguage = (targetLang: ProgrammingLanguage) => {
    if (!activeResult || loading) return;
    if (targetLang === activeResult.language) return;

    const groupKey = getProblemGroupKey(activeResult.problemPrompt, activeResult.groupKey);
    const cached = history.find(
      (item) =>
        item.language === targetLang &&
        getProblemGroupKey(item.problemPrompt, item.groupKey) === groupKey,
    );

    setLanguage(targetLang);
    setError(null);

    if (cached) {
      setActiveId(cached.id);
      setActiveSolutionId(cached.solutions[0]?.id ?? '');
      setActiveTab('solutions');
      return;
    }

    void handleSolve(activeResult.problemPrompt, targetLang, groupKey);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) {
      setActiveId(null);
    }
  };

  const handleToggleBookmark = (id: string) => {
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, bookmarked: !item.bookmarked } : item)),
    );
  };

  const handleAppendTestCases = (newCases: TestCaseItem[]) => {
    if (!activeId) return;
    setHistory((prev) =>
      prev.map((item) =>
        item.id === activeId
          ? { ...item, testCases: [...item.testCases, ...newCases] }
          : item,
      ),
    );
  };

  const handleUpdateNote = (solutionId: string, note: string) => {
    if (!activeId) return;
    setHistory((prev) =>
      prev.map((item) =>
        item.id === activeId
          ? {
              ...item,
              solutionNotes: { ...(item.solutionNotes ?? {}), [solutionId]: note },
            }
          : item,
      ),
    );
  };

  const handleAppendQA = (solutionId: string, qaItem: SolutionQAItem) => {
    if (!activeId) return;
    setHistory((prev) =>
      prev.map((item) =>
        item.id === activeId
          ? {
              ...item,
              solutionQA: {
                ...(item.solutionQA ?? {}),
                [solutionId]: [...(item.solutionQA?.[solutionId] ?? []), qaItem],
              },
            }
          : item,
      ),
    );
  };

  const handleSaveTrace = useCallback(
    (solutionId: string, trace: ExecutionTrace) => {
      if (!activeId) return;
      setHistory((prev) =>
        prev.map((item) =>
          item.id === activeId
            ? {
                ...item,
                solutions: item.solutions.map((sol) =>
                  sol.id === solutionId ? { ...sol, executionTrace: trace } : sol,
                ),
              }
            : item,
        ),
      );
    },
    [activeId],
  );

  const handleShareLink = async () => {
    if (!activeResult) return;
    setShareError(null);
    try {
      const encoded = encodeShareHash(activeResult);
      const url = `${window.location.origin}${window.location.pathname}#share=${encoded}`;
      if (url.length > 32000) {
        setShareError('This analysis is too large for a URL link. Use Export Markdown instead.');
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
    } catch {
      setShareError('Could not copy the share link. Try Export Markdown instead.');
    }
  };

  const handleExportMarkdown = () => {
    if (!activeResult) return;
    const md = buildMarkdownReport(activeResult);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeResult.problemTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.download = `${slug || 'logiclanes'}-${activeResult.language}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'solutions', label: 'Solutions' },
    { id: 'flow', label: 'Execution Flow' },
    { id: 'tests', label: 'Test Cases' },
    { id: 'compare', label: 'Compare' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111827] dark:bg-[#0C1118] dark:text-[#F1F5F9]">
      {/* Top Bar Contract: Brand — Nav Links — 1 Primary Action */}
      <header className="sticky top-0 z-40 h-[61px] bg-[#FFFFFF] dark:bg-[#111722] border-b border-[#E4E7EC] dark:border-[#232E3E] px-3 sm:px-6 flex items-center justify-between gap-3 md:gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="Open library sidebar"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#475569] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveId(null);
              setError(null);
            }}
            className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogo size={28} />
            <span className="flex flex-col">
              <span className="font-display text-[17px] leading-tight font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                LogicLanes
              </span>
              <span className="hidden sm:block text-[10px] leading-tight font-medium text-[#64748B] dark:text-[#94A3B8]">
                Master problems from every angle.
              </span>
            </span>
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const disabled = !activeResult;
            const isActive = activeResult && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'border-[#2563EB] text-[#0F172A] dark:border-[#60A5FA] dark:text-[#F8FAFC]'
                    : disabled
                      ? 'border-transparent text-[#94A3B8] dark:text-[#475569] cursor-not-allowed'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            setActiveId(null);
            setError(null);
            setShareError(null);
            setComposerSeed('');
          }}
          className="px-3 sm:px-4 py-2 text-xs font-medium rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          New Program
        </button>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0">
        <Sidebar
          history={history}
          activeId={activeId}
          onSelect={(id) => {
            const selected = history.find((item) => item.id === id);
            setActiveId(id);
            if (selected) setLanguage(selected.language);
            setActiveTab('solutions');
            setError(null);
            setShareError(null);
          }}
          onDelete={handleDeleteHistory}
          onToggleBookmark={handleToggleBookmark}
          onNewProgram={() => {
            setActiveId(null);
            setError(null);
            setShareError(null);
            setComposerSeed('');
          }}
          onClearHistory={() => {
            setHistory([]);
            setActiveId(null);
          }}
          onOpenGuide={() => setGuideOpen(true)}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1">
          {loading ? (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                    Generating {solutionCount} distinct {LANGUAGE_MAP[language].label} solutions · {elapsedSec}s
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Usually takes a few seconds — execution traces load on demand for faster results.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelSolve}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCE1E8] bg-[#FFFFFF] text-[#334155] hover:bg-[#F1F5F9] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:hover:bg-[#1C2635] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div>
                <div className="h-8 w-2/3 bg-[#E9EDF2] dark:bg-[#1A2433] rounded-md animate-pulse" />
                <div className="h-4 w-5/6 bg-[#EEF1F5] dark:bg-[#151E2B] rounded-md mt-3 animate-pulse" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-14 bg-[#FFFFFF] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 h-[420px] bg-[#FFFFFF] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg animate-pulse" />
                <div className="xl:col-span-5 space-y-4">
                  <div className="h-[190px] bg-[#FFFFFF] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg animate-pulse" />
                  <div className="h-[210px] bg-[#FFFFFF] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg animate-pulse" />
                </div>
              </div>
            </div>
          ) : !activeResult ? (
            <Composer
              language={language}
              onLanguageChange={setLanguage}
              solutionCount={solutionCount}
              onSolutionCountChange={setSolutionCount}
              style={style}
              onStyleChange={setStyle}
              onSubmit={handleSolve}
              onOpenGuide={() => setGuideOpen(true)}
              loading={loading}
              error={error}
              initialProblem={composerSeed}
            />
          ) : (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
              {/* Mobile view tabs */}
              <div className="grid grid-cols-2 sm:flex md:hidden items-center gap-1 p-1 bg-[#EEF1F5] dark:bg-[#131A24] rounded-lg">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`sm:flex-1 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      activeTab === item.id
                        ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#1F2A3A] dark:text-[#F8FAFC]'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Problem Summary Header + One-Click Language Switcher */}
              <div className="pb-5 border-b border-[#E4E7EC] dark:border-[#232E3E] space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mb-1.5">
                      <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">
                        {LANGUAGE_MAP[activeResult.language]?.label ?? activeResult.languageLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {activeResult.solutions.length} approaches
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {activeResult.testCases.length} test cases
                      </span>
                    </div>
                    <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] text-balance">
                      {activeResult.problemTitle}
                    </h1>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                      {activeResult.problemSummary}
                    </p>

                    {activeResult.constraints.length > 0 && (
                      <p className="mt-2.5 text-xs text-[#64748B] dark:text-[#8292A8]">
                        <span className="font-medium text-[#475569] dark:text-[#CBD5E1]">
                          Constraints:{' '}
                        </span>
                        {activeResult.constraints.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(activeResult.id)}
                      title="Bookmark this program in your Saved history filter"
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeResult.bookmarked
                          ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] dark:border-[#78350F] dark:bg-[#291E0F] dark:text-[#FBBF24]'
                          : 'border-[#DCE1E8] bg-[#FFFFFF] text-[#334155] hover:bg-[#F8F9FB] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:hover:bg-[#1C2635]'
                      }`}
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={activeResult.bookmarked ? 'currentColor' : 'none'}
                      />
                      <span>{activeResult.bookmarked ? 'Saved' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShareLink}
                      title="Copy a shareable link to this problem analysis"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DCE1E8] bg-[#FFFFFF] text-[#334155] hover:bg-[#F8F9FB] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:hover:bg-[#1C2635] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {shareCopied ? (
                        <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>{shareCopied ? 'Link copied' : 'Share link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      title="Download all solutions, complexity table, and test cases as Markdown"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DCE1E8] bg-[#FFFFFF] text-[#334155] hover:bg-[#F8F9FB] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:hover:bg-[#1C2635] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Markdown</span>
                    </button>
                  </div>
                </div>

                {/* One-click Language Switcher Bar (switches instantly if cached, else generates directly) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {LANGUAGES.map((lang) => {
                      const isActive = lang.id === activeResult.language;
                      const isCached = cachedLanguages.has(lang.id);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => handleSwitchLanguage(lang.id)}
                          title={
                            isActive
                              ? `Currently viewing ${lang.label} solutions`
                              : isCached
                                ? `Switch instantly to cached ${lang.label} solutions`
                                : `Generate solutions for this problem in ${lang.label}`
                          }
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-[#2563EB] text-white border-[#2563EB] dark:bg-[#3B82F6] dark:border-[#3B82F6]'
                              : isCached
                                ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] hover:bg-[#DBEAFE] dark:bg-[#17253B] dark:text-[#7AB3FF] dark:border-[#274066]'
                                : 'bg-[#FFFFFF] text-[#334155] border-[#E4E7EC] hover:border-[#CBD5E1] hover:bg-[#F8F9FB] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:border-[#232E3E] dark:hover:border-[#334155]'
                          }`}
                        >
                          {lang.label}
                        </button>
                      );
                    })}
                  </div>

                  {(error || shareError) && (
                    <div
                      role="alert"
                      className="px-3.5 py-2.5 text-xs rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#5C2629] dark:bg-[#2A1517] dark:text-[#FCA5A5]"
                    >
                      {error || shareError}
                    </div>
                  )}
                </div>
              </div>

              {/* Active Tab Content */}
              {activeTab === 'solutions' && (
                <SolutionsView
                  result={activeResult}
                  activeSolutionId={activeSolutionId}
                  onSelectSolution={setActiveSolutionId}
                  onOpenExecutionFlow={() => setActiveTab('flow')}
                  onUpdateNote={handleUpdateNote}
                  onAppendQA={handleAppendQA}
                />
              )}

              {activeTab === 'flow' && (
                <ExecutionFlowView
                  result={activeResult}
                  activeSolutionId={activeSolutionId}
                  onSelectSolution={setActiveSolutionId}
                  onSaveTrace={handleSaveTrace}
                />
              )}

              {activeTab === 'tests' && (
                <TestCasesView
                  key={activeResult.id}
                  result={activeResult}
                  activeSolutionId={activeSolutionId}
                  onSelectSolution={setActiveSolutionId}
                  onAppendTestCases={handleAppendTestCases}
                />
              )}

              {activeTab === 'compare' && (
                <CompareView key={activeResult.id} result={activeResult} />
              )}
            </div>
          )}
          </div>

          <footer className="mt-10 border-t border-[#E4E7EC] dark:border-[#232E3E] px-4 sm:px-6 lg:px-8 py-4">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#8292A8]">
              <p>© {new Date().getFullYear()} LogicLanes. All rights reserved.</p>
              <div className="flex items-center gap-4">
                <span>Provided as-is for learning &amp; reference.</span>
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="font-medium text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] underline underline-offset-2 transition-colors cursor-pointer"
                >
                  Terms &amp; Notice
                </button>
              </div>
            </div>
          </footer>
        </main>
      </div>

      <FeatureGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        hasActiveProgram={Boolean(activeResult)}
        onJumpToTab={(tab) => setActiveTab(tab)}
      />

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
