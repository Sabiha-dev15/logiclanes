import { useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  CircleHelp,
  Loader2,
  Play,
  Plus,
  XCircle,
} from 'lucide-react';
import type { SolveResult, TestCaseItem, VerifyTestResult } from '../../shared/types';
import { fetchApiJson } from '../utils/api';

interface TestCasesViewProps {
  result: SolveResult;
  activeSolutionId: string;
  onSelectSolution: (id: string) => void;
  onAppendTestCases: (newCases: TestCaseItem[]) => void;
}

const CATEGORIES = ['All', 'Standard', 'Edge Case', 'Boundary', 'Performance'] as const;

export function TestCasesView({
  result,
  activeSolutionId,
  onSelectSolution,
  onAppendTestCases,
}: TestCasesViewProps) {
  const active =
    result.solutions.find((s) => s.id === activeSolutionId) ?? result.solutions[0];

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [customInput, setCustomInput] = useState('');
  const [customExpected, setCustomExpected] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [generatingMore, setGeneratingMore] = useState(false);
  const [traceError, setTraceError] = useState<string | null>(null);
  const [customResult, setCustomResult] = useState<VerifyTestResult | null>(null);
  const [caseResults, setCaseResults] = useState<Record<string, VerifyTestResult>>({});
  const [runningCaseId, setRunningCaseId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const visibleCases = result.testCases.filter((tc) =>
    category === 'All' ? true : tc.category === category,
  );

  const runVerification = async (
    input: string,
    expectedOutput?: string,
    caseId?: string,
  ): Promise<VerifyTestResult | null> => {
    if (!active || !input.trim()) return null;
    setTraceError(null);
    if (caseId) {
      setRunningCaseId(caseId);
    } else {
      setVerifying(true);
    }

    try {
      const data = await fetchApiJson<VerifyTestResult>('/api/verify-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: result.problemTitle,
          language: result.language,
          solutionName: active.name,
          code: active.code,
          input,
          expectedOutput,
        }),
      });

      if (caseId) {
        setCaseResults((prev) => ({ ...prev, [caseId]: data }));
      } else {
        setCustomResult(data);
      }
      return data;
    } catch (err) {
      setTraceError(err instanceof Error ? err.message : 'Unable to trace test case.');
      return null;
    } finally {
      setRunningCaseId(null);
      setVerifying(false);
    }
  };

  const handleRunAll = async () => {
    if (!active || visibleCases.length === 0 || batchRunning) return;
    setBatchRunning(true);
    setTraceError(null);
    setBatchProgress({ done: 0, total: visibleCases.length });

    for (let i = 0; i < visibleCases.length; i++) {
      const tc = visibleCases[i];
      await runVerification(tc.input, tc.expectedOutput, tc.id);
      setBatchProgress({ done: i + 1, total: visibleCases.length });
    }

    setBatchRunning(false);
  };

  const handleSaveCustomToSuite = () => {
    const trimmedIn = customInput.trim();
    if (!trimmedIn) return;
    const expected = customExpected.trim() || customResult?.actualOutput || 'TBD';
    const newCase: TestCaseItem = {
      id: `tc-custom-${Date.now()}`,
      name: `Custom case ${result.testCases.length + 1}`,
      category: 'Edge Case',
      input: trimmedIn,
      expectedOutput: expected,
      explanation: customResult?.explanation || 'Custom test case added by user.',
    };
    onAppendTestCases([newCase]);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleGenerateMore = async () => {
    setTraceError(null);
    setGeneratingMore(true);
    try {
      const data = await fetchApiJson<{ testCases: TestCaseItem[] }>('/api/generate-tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemTitle: result.problemTitle,
          problemSummary: result.problemSummary,
          language: result.language,
          existingInputs: result.testCases.map((tc) => tc.input),
          count: 4,
        }),
      });
      if (Array.isArray(data.testCases) && data.testCases.length > 0) {
        onAppendTestCases(data.testCases);
      }
    } catch (err) {
      setTraceError(
        err instanceof Error ? err.message : 'Failed to generate additional test cases.',
      );
    } finally {
      setGeneratingMore(false);
    }
  };

  const tracedSummary = visibleCases.reduce(
    (acc, tc) => {
      const res = caseResults[tc.id];
      if (!res) return acc;
      if (res.status === 'Passed') acc.passed += 1;
      else if (res.status === 'Failed') acc.failed += 1;
      else acc.traced += 1;
      return acc;
    },
    { passed: 0, failed: 0, traced: 0 },
  );

  return (
    <div className="space-y-6">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF1F5] dark:bg-[#131A24] border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg">
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All'
                ? result.testCases.length
                : result.testCases.filter((tc) => tc.category === cat).length;
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-[#FFFFFF] dark:bg-[#1F2A3A] text-[#111827] dark:text-[#F8FAFC] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {cat} <span className="tabular-nums opacity-70">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={batchRunning || visibleCases.length === 0}
            onClick={handleRunAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {batchRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>
              {batchRunning
                ? `Tracing ${batchProgress.done} / ${batchProgress.total}`
                : 'Run all tests'}
            </span>
          </button>

          <button
            type="button"
            disabled={generatingMore || batchRunning}
            onClick={handleGenerateMore}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#FFFFFF] dark:bg-[#131A24] text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F8F9FB] dark:hover:bg-[#1C2635] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generatingMore ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>{generatingMore ? 'Generating cases' : 'Generate more edge cases'}</span>
          </button>
        </div>
      </div>

      {traceError && (
        <div
          role="alert"
          className="px-4 py-3 text-xs rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#5C2629] dark:bg-[#2A1517] dark:text-[#FCA5A5]"
        >
          {traceError}
        </div>
      )}

      {/* Test Cases Table */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] dark:border-[#232E3E] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Test suite
            </h2>
            {tracedSummary.passed + tracedSummary.failed + tracedSummary.traced > 0 && (
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {tracedSummary.passed} passed · {tracedSummary.failed} mismatch
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>Trace against:</span>
            <select
              value={active?.id ?? ''}
              onChange={(e) => {
                onSelectSolution(e.target.value);
                setCaseResults({});
              }}
              className="text-xs font-medium bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md px-2.5 py-1 text-[#111827] dark:text-[#F1F5F9]"
            >
              {result.solutions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EEF1F5] dark:border-[#202A38] bg-[#F8F9FB] dark:bg-[#0F1621] text-[#64748B] dark:text-[#8292A8]">
                <th className="px-5 py-3 font-medium">Case</th>
                <th className="px-4 py-3 font-medium">Input</th>
                <th className="px-4 py-3 font-medium">Expected output</th>
                <th className="px-4 py-3 font-medium">Verification</th>
                <th className="px-5 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1D2736]">
              {visibleCases.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[#64748B] dark:text-[#8292A8]"
                  >
                    No test cases in this category yet.
                  </td>
                </tr>
              ) : (
                visibleCases.map((tc) => {
                  const traced = caseResults[tc.id];
                  const isRunning = runningCaseId === tc.id;
                  return (
                    <tr key={tc.id} className="align-top hover:bg-[#FAFBFD] dark:hover:bg-[#17202E]">
                      <td className="px-5 py-3.5 max-w-[240px]">
                        <p className="font-medium text-[#111827] dark:text-[#F1F5F9] text-[13px]">
                          {tc.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#8292A8]">
                          {tc.category}
                        </p>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                          {tc.explanation}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#0F172A] dark:text-[#E2E8F0] break-all max-w-[240px]">
                        {tc.input}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#0F172A] dark:text-[#E2E8F0] break-all max-w-[200px]">
                        {tc.expectedOutput}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {traced ? (
                          <div>
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                traced.status === 'Passed'
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : traced.status === 'Failed'
                                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                                    : 'text-[#2563EB] dark:text-[#60A5FA]'
                              }`}
                            >
                              {traced.status === 'Passed' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : traced.status === 'Failed' ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CircleHelp className="w-3.5 h-3.5" />
                              )}
                              {traced.status}
                            </span>
                            <p className="mt-1 font-mono text-[11px] text-[#475569] dark:text-[#94A3B8] max-w-[180px] truncate">
                              Got: {traced.actualOutput}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[#94A3B8] dark:text-[#64748B]">Not traced</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isRunning || batchRunning}
                          onClick={() => runVerification(tc.input, tc.expectedOutput, tc.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-[#17253B] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {isRunning ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                          <span>{isRunning ? 'Tracing' : 'Trace'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Test Case Dry-Run Panel */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Try a custom input
            </h3>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Trace <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">{active?.name}</span>{' '}
              ({result.languageLabel}) step by step and optionally save it to your suite.
            </p>
          </div>
          {savedNotice && (
            <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
              Saved to test suite
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-5">
            <label
              htmlFor="custom-test-input"
              className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
            >
              Custom input
            </label>
            <input
              id="custom-test-input"
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={result.testCases[0]?.input ?? 'Enter sample input...'}
              className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
          </div>
          <div className="md:col-span-3">
            <label
              htmlFor="custom-test-expected"
              className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
            >
              Expected output
            </label>
            <input
              id="custom-test-expected"
              type="text"
              value={customExpected}
              onChange={(e) => setCustomExpected(e.target.value)}
              placeholder={result.testCases[0]?.expectedOutput ?? 'Optional'}
              className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md text-[#111827] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
          </div>
          <div className="md:col-span-4 flex items-end gap-2">
            <button
              type="button"
              disabled={verifying || !customInput.trim()}
              onClick={() => runVerification(customInput, customExpected || undefined)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {verifying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{verifying ? 'Tracing' : 'Run trace'}</span>
            </button>
            <button
              type="button"
              disabled={!customInput.trim()}
              onClick={handleSaveCustomToSuite}
              title="Save this custom test case to the problem's test suite"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#FFFFFF] dark:bg-[#131A24] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F8F9FB] dark:hover:bg-[#1C2635] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save to suite</span>
            </button>
          </div>
        </div>

        {customResult && (
          <div className="mt-5 pt-5 border-t border-[#EEF1F5] dark:border-[#202A38] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                {customResult.status === 'Passed' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#4ADE80]">
                    <CheckCircle2 className="w-4 h-4" />
                    Passed
                  </span>
                ) : customResult.status === 'Failed' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#B91C1C] dark:text-[#F87171]">
                    <XCircle className="w-4 h-4" />
                    Mismatch
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-[#60A5FA]">
                    <CircleHelp className="w-4 h-4" />
                    Traced
                  </span>
                )}
                <span aria-hidden="true" className="text-[#94A3B8]">
                  ·
                </span>
                <span className="font-mono text-xs text-[#111827] dark:text-[#F1F5F9]">
                  Actual output: {customResult.actualOutput}
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              {customResult.explanation}
            </p>

            {customResult.steps.length > 0 && (
              <ol className="space-y-2">
                {customResult.steps.map((s) => (
                  <li
                    key={s.stepNumber}
                    className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-xs border-b border-[#F1F5F9] dark:border-[#1D2736] pb-2 last:border-b-0"
                  >
                    <span className="font-mono text-[#64748B] dark:text-[#8292A8] tabular-nums shrink-0">
                      {String(s.stepNumber).padStart(2, '0')}.
                    </span>
                    <span className="flex-1 text-[#334155] dark:text-[#CBD5E1]">
                      {s.description}
                    </span>
                    <code className="font-mono text-[11px] text-[#0F172A] dark:text-[#E2E8F0] shrink-0">
                      {s.state}
                    </code>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
