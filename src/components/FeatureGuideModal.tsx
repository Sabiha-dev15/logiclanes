import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Code2,
  FlaskConical,
  GitBranch,
  Play,
  Scale,
  X,
} from 'lucide-react';

export type GuideTargetTab = 'solutions' | 'flow' | 'tests' | 'compare' | null;

interface FeatureGuideModalProps {
  open: boolean;
  onClose: () => void;
  hasActiveProgram: boolean;
  onJumpToTab: (tab: Exclude<GuideTargetTab, null>) => void;
}

interface GuideStep {
  id: string;
  number: string;
  title: string;
  summary: string;
  details: string[];
  tip: string;
  targetTab: GuideTargetTab;
  targetLabel?: string;
  icon: typeof Code2;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'single-lang',
    number: '01',
    title: 'Single-language multi-solution composer',
    summary:
      'Pick one programming language (such as Java, Python, JavaScript, TypeScript, C++, Go, Rust, or SQL) and describe a problem or paste existing code.',
    details: [
      'Every solution returned uses strictly your selected language—never mixed languages.',
      'Choose 2, 3, or 4 distinct approaches and pick a focus such as Balanced progression, Interview focus, Production clean, or Low memory.',
      'Click any starter problem card on the home screen to try the workspace immediately without typing.',
    ],
    tip: 'Shortcut: press Ctrl+Enter (or Cmd+Enter on Mac) inside the problem box to generate solutions.',
    targetTab: null,
    icon: Code2,
  },
  {
    id: 'solutions',
    number: '02',
    title: 'Solutions, walkthroughs, and complexity',
    summary:
      'Switch between each approach tab to inspect full source code alongside plain-English explanations and Big-O bounds.',
    details: [
      'Read the Core intuition, numbered How it works steps, strengths, trade-offs, and edge cases handled.',
      'Review Best, Average, and Worst-case time complexity plus auxiliary space reasoning.',
      'Use Copy, Save (downloads with the proper extension such as .java or .py), and Wrap inside every code block.',
    ],
    tip: 'Use the Export Markdown button at the top of any solved problem to save complete study notes.',
    targetTab: 'solutions',
    targetLabel: 'Open Solutions',
    icon: Code2,
  },
  {
    id: 'runner',
    number: '03',
    title: 'Editable Run Code sandbox',
    summary:
      'Click Run code beneath a solution to open an editable scratchpad with optional stdin, live output, errors, and runtime duration.',
    details: [
      'JavaScript runs safely inside an isolated browser Web Worker with network access blocked and a 2.5s timeout.',
      'Python, TypeScript, C, and C++ run on the server in temporary directories with strict CPU/memory/file-size limits and no API keys exposed.',
      'Languages without local compilers in this container (Java, Go, Rust, C#, Kotlin, Swift, SQL) offer a clearly labeled Simulate run dry-run trace instead.',
    ],
    tip: 'Editing code inside the runner scratchpad never overwrites the original reference solution.',
    targetTab: 'solutions',
    targetLabel: 'Try Run code',
    icon: Play,
  },
  {
    id: 'flow',
    number: '04',
    title: 'Visual Execution Flow and variable watch',
    summary:
      'Watch how the algorithm moves through each stage with a flowchart diagram synced to exact code line numbers.',
    details: [
      'Click any stage card in the flow diagram to jump directly to that phase of execution.',
      'Use Play / Pause, Step Back / Forward, the progress scrubber, and speed controls (0.5x, 1x, 2x).',
      'The Variable state table highlights values marked Updated on the current step.',
    ],
    tip: 'Switch approaches at the top of Execution Flow to compare how control flow differs between brute force and optimal code.',
    targetTab: 'flow',
    targetLabel: 'Open Execution Flow',
    icon: GitBranch,
  },
  {
    id: 'tests',
    number: '05',
    title: 'Test Cases and custom input tracing',
    summary:
      'Validate edge cases, boundary inputs, and your own custom values against any generated approach.',
    details: [
      'Filter the suite by Standard, Edge Case, Boundary, or Performance categories.',
      'Click Trace on any row to verify the active solution step by step, or test your own values under Try a custom input.',
      'Click Generate more edge cases to append new non-duplicate tricky inputs to the suite.',
    ],
    tip: 'Switch the Trace against dropdown to re-verify test cases across different approaches.',
    targetTab: 'tests',
    targetLabel: 'Open Test Cases',
    icon: FlaskConical,
  },
  {
    id: 'compare',
    number: '06',
    title: 'Complexity matrix and side-by-side compare',
    summary:
      'Contrast every approach numerically and visually so you know when an optimization truly pays off.',
    details: [
      'Scan Time (best, average, worst), Space (aux), Readability, and Best for in one matrix table.',
      'Drag the input size slider (n = 10 to 10,000) to see estimated operation growth on a log-scale SVG chart.',
      'Pick any two solutions in the side-by-side viewer to inspect their code next to each other.',
    ],
    tip: 'For small inputs, a simpler solution with lower memory overhead can sometimes be easier to maintain.',
    targetTab: 'compare',
    targetLabel: 'Open Compare',
    icon: Scale,
  },
  {
    id: 'library',
    number: '07',
    title: 'History library, bookmarks, and theme',
    summary:
      'Every generated problem is saved locally in your browser so you can revisit and organize past analyses.',
    details: [
      'Search saved programs by title, language, or prompt text inside the left sidebar.',
      'Bookmark important problems and filter with All / Saved to build a quick revision list.',
      'Toggle between Light mode and Dark mode at the bottom of the sidebar.',
    ],
    tip: 'History lives in your browser storage—use Clear all anytime to reset your list.',
    targetTab: null,
    icon: Bookmark,
  },
];

export function FeatureGuideModal({
  open,
  onClose,
  hasActiveProgram,
  onJumpToTab,
}: FeatureGuideModalProps) {
  const [mode, setMode] = useState<'tour' | 'all'>('tour');
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (mode === 'tour') {
        if (e.key === 'ArrowRight') {
          setStepIdx((prev) => Math.min(GUIDE_STEPS.length - 1, prev + 1));
        } else if (e.key === 'ArrowLeft') {
          setStepIdx((prev) => Math.max(0, prev - 1));
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, mode, onClose]);

  if (!open) return null;

  const current = GUIDE_STEPS[stepIdx] ?? GUIDE_STEPS[0];
  const CurrentIcon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="feature-guide-title"
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl border border-[#E4E7EC] dark:border-[#232E3E] bg-[#FFFFFF] dark:bg-[#131A24] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#E4E7EC] dark:border-[#232E3E] flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="feature-guide-title"
              className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              LogicLanes guide
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              Quick tour and notes covering every feature in the workspace.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 bg-[#EEF1F5] dark:bg-[#0C1118] rounded-md">
              <button
                type="button"
                onClick={() => setMode('tour')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'tour'
                    ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#1F2A3A] dark:text-[#F8FAFC]'
                    : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                Tour
              </button>
              <button
                type="button"
                onClick={() => setMode('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'all'
                    ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#1F2A3A] dark:text-[#F8FAFC]'
                    : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                All features
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="p-1.5 rounded-md text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === 'tour' ? (
          <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
            {/* Step index bar */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {GUIDE_STEPS.map((s, idx) => {
                const active = idx === stepIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    title={`${s.number}. ${s.title}`}
                    className={`py-1.5 text-[11px] font-mono tabular-nums rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold dark:border-[#3B82F6] dark:bg-[#17253B] dark:text-[#7AB3FF]'
                        : 'border-[#E4E7EC] bg-[#F8F9FB] text-[#64748B] hover:border-[#CBD5E1] dark:border-[#232E3E] dark:bg-[#0C1118] dark:text-[#8292A8]'
                    }`}
                  >
                    {s.number}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-lg border border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                  <CurrentIcon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-mono text-[#64748B] dark:text-[#8292A8]">
                    Step {stepIdx + 1} of {GUIDE_STEPS.length}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-0.5">
                    {current.title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    {current.summary}
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5 pt-2">
                {current.details.map((line, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]"
                  >
                    <span className="font-mono text-xs text-[#64748B] dark:text-[#8292A8] pt-0.5 shrink-0">
                      {i + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="px-4 py-3 rounded-lg bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#E4E7EC] dark:border-[#232E3E] text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">Tip: </span>
                {current.tip}
              </div>

              {hasActiveProgram && current.targetTab && current.targetLabel && (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToTab(current.targetTab!);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  <span>{current.targetLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-5 overflow-y-auto flex-1 divide-y divide-[#EEF1F5] dark:divide-[#202A38]">
            {GUIDE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.id} className="py-4 first:pt-1 last:pb-1 flex items-start gap-3.5">
                  <div className="p-2 rounded-md border border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      {step.number}. {step.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                      {step.summary}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B] dark:text-[#8292A8]">
                      {step.tip}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0F1621] flex items-center justify-between gap-3">
          {mode === 'tour' ? (
            <>
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#FFFFFF] dark:bg-[#131A24] text-[#334155] dark:text-[#CBD5E1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  Close
                </button>
                {stepIdx < GUIDE_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((prev) => prev + 1)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <span className="text-xs text-[#64748B] dark:text-[#8292A8]">
                7 workspace features
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] cursor-pointer"
              >
                Got it
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
