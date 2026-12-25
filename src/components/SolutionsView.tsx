import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  MinusCircle,
  Play,
  Send,
} from 'lucide-react';
import type {
  AskSolutionResponse,
  SolutionQAItem,
  SolveResult,
} from '../../shared/types';
import { fetchApiJson } from '../utils/api';
import { getComplexityTone } from '../utils/complexity';
import { getExecutionCapability } from '../utils/runCode';
import { CodeBlock } from './CodeBlock';
import { RunPanel } from './RunPanel';

interface SolutionsViewProps {
  result: SolveResult;
  activeSolutionId: string;
  onSelectSolution: (id: string) => void;
  onOpenExecutionFlow: () => void;
  onUpdateNote: (solutionId: string, note: string) => void;
  onAppendQA: (solutionId: string, item: SolutionQAItem) => void;
}

const QUICK_QUESTIONS = [
  'Why choose this data structure?',
  'Can this be written more simply?',
  'Walk through a tricky edge case',
];

function toneTextClass(notation: string): string {
  const tone = getComplexityTone(notation);
  if (tone === 'good') return 'text-[#15803D] dark:text-[#4ADE80]';
  if (tone === 'mid') return 'text-[#B45309] dark:text-[#FBBF24]';
  return 'text-[#B91C1C] dark:text-[#F87171]';
}

export function SolutionsView({
  result,
  activeSolutionId,
  onSelectSolution,
  onOpenExecutionFlow,
  onUpdateNote,
  onAppendQA,
}: SolutionsViewProps) {
  const [showRunner, setShowRunner] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [revealedHints, setRevealedHints] = useState(0);
  const [practiceAttempt, setPracticeAttempt] = useState('');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);

  const active =
    result.solutions.find((s) => s.id === activeSolutionId) ?? result.solutions[0];

  useEffect(() => {
    setRevealedHints(0);
    setPracticeAttempt('');
    setQaError(null);
  }, [active?.id, result.id]);

  if (!active) return null;

  const canRunNatively = getExecutionCapability(result.language) !== 'trace-only';
  const currentNote = result.solutionNotes?.[active.id] ?? '';
  const qaThread = result.solutionQA?.[active.id] ?? [];

  const hints = [
    active.keyIdea,
    ...active.stepByStepExplanation.slice(0, 3),
  ].filter(Boolean);

  const handleNoteChange = (value: string) => {
    onUpdateNote(active.id, value);
    setNoteSavedFlash(true);
    window.setTimeout(() => setNoteSavedFlash(false), 1200);
  };

  const handleAsk = async (rawQuestion?: string) => {
    const q = (rawQuestion ?? question).trim();
    if (!q || asking) return;
    setAsking(true);
    setQaError(null);
    if (!rawQuestion) setQuestion('');

    try {
      const data = await fetchApiJson<AskSolutionResponse>('/api/ask-solution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: result.problemTitle,
          language: result.language,
          solutionName: active.name,
          code: active.code,
          question: q,
          history: qaThread.map((item) => ({
            question: item.question,
            answer: item.answer,
          })),
        }),
      });

      onAppendQA(active.id, {
        id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        question: q,
        answer: data.answer,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Approach switcher */}
      <div
        className={`grid grid-cols-1 gap-1.5 p-1 bg-[#EEF1F5] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg items-stretch ${
          result.solutions.length === 2
            ? 'sm:grid-cols-2'
            : result.solutions.length === 4
              ? 'sm:grid-cols-2 xl:grid-cols-4'
              : 'sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {result.solutions.map((sol) => {
          const isSelected = sol.id === active.id;
          return (
            <button
              key={sol.id}
              type="button"
              onClick={() => onSelectSolution(sol.id)}
              title={`View ${sol.name} (${sol.approachType} · ${sol.complexity.timeWorst})`}
              className={`min-w-0 w-full h-full flex flex-col justify-between text-left px-3.5 py-2.5 rounded-md transition-colors overflow-hidden cursor-pointer ${
                isSelected
                  ? 'bg-[#FFFFFF] dark:bg-[#1F2A3A] text-[#111827] dark:text-[#F8FAFC] shadow-xs'
                  : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <span className="text-[13px] font-semibold leading-snug whitespace-normal break-words">
                {sol.name}
              </span>
              <span className="mt-1 text-[11px] leading-snug text-[#64748B] dark:text-[#8292A8] whitespace-normal break-words">
                {sol.approachType}
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{sol.complexity.timeWorst}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Main solution summary & code */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mb-1">
                <span>{result.languageLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{active.approachType}</span>
                <span aria-hidden="true">·</span>
                <span>{active.complexity.bestFor}</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] break-words">
                {active.name}
              </h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                {active.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPracticeMode((prev) => !prev)}
              title="Hide the solution code and practice solving with step-by-step hints"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                practiceMode
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6] dark:bg-[#17253B] dark:text-[#7AB3FF]'
                  : 'border-[#DCE1E8] bg-[#FFFFFF] text-[#334155] hover:bg-[#F8F9FB] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#CBD5E1] dark:hover:bg-[#1C2635]'
              }`}
            >
              {practiceMode ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reveal solution</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Practice mode</span>
                </>
              )}
            </button>
          </div>

          {practiceMode ? (
            <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Solution hidden for practice
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Draft your {result.languageLabel} attempt below and reveal hints one step at a time.
                  </p>
                </div>
                {revealedHints < hints.length && (
                  <button
                    type="button"
                    onClick={() => setRevealedHints((prev) => Math.min(hints.length, prev + 1))}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#EEF1F5] dark:hover:bg-[#1A2433] whitespace-nowrap cursor-pointer"
                  >
                    Show hint {revealedHints + 1} / {hints.length}
                  </button>
                )}
              </div>

              {revealedHints > 0 && (
                <ol className="space-y-2 border-t border-[#EEF1F5] dark:border-[#202A38] pt-3">
                  {hints.slice(0, revealedHints).map((hint, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1]"
                    >
                      <span className="font-mono text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                        Hint {idx + 1}:
                      </span>
                      <span>{hint}</span>
                    </li>
                  ))}
                </ol>
              )}

              <textarea
                value={practiceAttempt}
                onChange={(e) => setPracticeAttempt(e.target.value)}
                rows={10}
                spellCheck={false}
                placeholder={`Write your ${result.languageLabel} solution attempt here...`}
                className="w-full font-mono text-[12.5px] leading-relaxed p-3 rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#0F172A] dark:text-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              />

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setPracticeMode(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reveal {result.languageLabel} solution</span>
                </button>
              </div>
            </div>
          ) : (
            <CodeBlock
              code={active.code}
              language={result.language}
              fileName={`${result.problemTitle}_${active.name}`}
              label={`${result.languageLabel} · ${active.name}`}
              maxHeightClass="max-h-[560px]"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowRunner((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showRunner
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6] dark:bg-[#17253B] dark:text-[#7AB3FF]'
                  : 'border-[#DCE1E8] bg-[#FFFFFF] text-[#111827] hover:bg-[#F8F9FB] dark:border-[#2A374C] dark:bg-[#131A24] dark:text-[#F1F5F9] dark:hover:bg-[#1C2635]'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {showRunner
                  ? 'Hide runner'
                  : canRunNatively
                    ? 'Run code'
                    : 'Simulate run'}
              </span>
            </button>

            <div className="flex items-center gap-4 min-w-0">
              <span className="hidden sm:inline text-xs text-[#64748B] dark:text-[#8292A8] truncate">
                Sample:{' '}
                <code className="font-mono text-[#334155] dark:text-[#CBD5E1]">
                  {active.executionTrace.sampleInput}
                </code>
              </span>
              <button
                type="button"
                onClick={onOpenExecutionFlow}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Visualize execution flow</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {showRunner && (
            <RunPanel
              key={`${result.id}-${active.id}`}
              problemTitle={result.problemTitle}
              solutionName={active.name}
              language={result.language}
              languageLabel={result.languageLabel}
              initialCode={practiceMode && practiceAttempt.trim() ? practiceAttempt : active.code}
              defaultInput={active.executionTrace.sampleInput}
            />
          )}

          {/* Follow-up Q&A */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Ask about this solution
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={asking}
                  onClick={() => handleAsk(q)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#334155] dark:text-[#CBD5E1] hover:border-[#93C5FD] dark:hover:border-[#3B82F6] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {qaThread.length > 0 && (
              <div className="space-y-3 pt-1 max-h-[340px] overflow-y-auto">
                {qaThread.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#EEF1F5] dark:border-[#202A38] space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.question}
                    </p>
                    <p className="text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1] whitespace-pre-wrap">
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {qaError && (
              <p className="text-xs text-[#B91C1C] dark:text-[#F87171]" role="alert">
                {qaError}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask anything about this ${result.languageLabel} approach...`}
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {asking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{asking ? 'Thinking' : 'Ask'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Complexity, Explanation & Notes panel */}
        <div className="xl:col-span-5 space-y-6">
          {/* Complexity Table */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
            <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9] mb-3.5">
              Time and space complexity
            </h3>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pb-4 border-b border-[#EEF1F5] dark:border-[#202A38]">
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#8292A8]">Time (worst)</dt>
                <dd
                  className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${toneTextClass(
                    active.complexity.timeWorst,
                  )}`}
                >
                  {active.complexity.timeWorst}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#8292A8]">Space (auxiliary)</dt>
                <dd
                  className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${toneTextClass(
                    active.complexity.spaceAuxiliary,
                  )}`}
                >
                  {active.complexity.spaceAuxiliary}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#8292A8]">Time (best)</dt>
                <dd className="font-mono text-sm font-medium text-[#111827] dark:text-[#E2E8F0] tabular-nums mt-0.5">
                  {active.complexity.timeBest}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#8292A8]">Time (average)</dt>
                <dd className="font-mono text-sm font-medium text-[#111827] dark:text-[#E2E8F0] tabular-nums mt-0.5">
                  {active.complexity.timeAverage}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-3 text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              <p>
                <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">Time: </span>
                {active.complexity.timeReason}
              </p>
              <p>
                <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">Space: </span>
                {active.complexity.spaceReason}
              </p>
            </div>
          </div>

          {/* Intuition & walkthrough */}
          {!practiceMode && (
            <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5 space-y-4">
              <div>
                <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9] mb-1.5">
                  Core intuition
                </h3>
                <p className="text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  {active.keyIdea}
                </p>
              </div>

              <div className="pt-4 border-t border-[#EEF1F5] dark:border-[#202A38]">
                <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9] mb-2.5">
                  How it works
                </h3>
                <ol className="space-y-2.5">
                  {active.stepByStepExplanation.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]"
                    >
                      <span className="font-mono text-xs font-medium text-[#64748B] dark:text-[#8292A8] tabular-nums pt-0.5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* Pros / Cons / When to use */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-2">
                  Strengths
                </h4>
                <ul className="space-y-1.5">
                  {active.pros.map((pro, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] mb-2">
                  Trade-offs
                </h4>
                <ul className="space-y-1.5">
                  {active.cons.map((con, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]"
                    >
                      <MinusCircle className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-3.5 border-t border-[#EEF1F5] dark:border-[#202A38] text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                When to choose:{' '}
              </span>
              {active.whenToUse}
            </div>

            {active.edgeCasesHandled.length > 0 && (
              <div className="pt-3 border-t border-[#EEF1F5] dark:border-[#202A38] text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Edge cases handled:{' '}
                </span>
                {active.edgeCasesHandled.join(' · ')}
              </div>
            )}
          </div>

          {/* Personal Study Notes */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Personal notes
              </h3>
              <span className="text-[11px] text-[#64748B] dark:text-[#8292A8]">
                {noteSavedFlash ? 'Saved' : 'Auto-saved'}
              </span>
            </div>
            <textarea
              value={currentNote}
              onChange={(e) => handleNoteChange(e.target.value)}
              rows={4}
              placeholder="Write reminders, interview talking points, or gotchas for this approach..."
              className="w-full text-xs leading-relaxed p-3 rounded-md border border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#111827] dark:text-[#F1F5F9] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
