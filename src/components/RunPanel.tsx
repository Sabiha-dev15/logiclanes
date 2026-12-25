import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import type {
  ProgrammingLanguage,
  RunCodeResult,
  VerifyTestResult,
} from '../../shared/types';
import {
  executeCode,
  getExecutionCapability,
  getRuntimeLabel,
} from '../utils/runCode';
import { fetchApiJson } from '../utils/api';

interface RunPanelProps {
  problemTitle: string;
  solutionName: string;
  language: ProgrammingLanguage;
  languageLabel: string;
  initialCode: string;
  defaultInput?: string;
}

export function RunPanel({
  problemTitle,
  solutionName,
  language,
  languageLabel,
  initialCode,
  defaultInput = '',
}: RunPanelProps) {
  const capability = getExecutionCapability(language);
  const runtimeLabel = getRuntimeLabel(language);

  const [editableCode, setEditableCode] = useState(initialCode);
  const [stdin, setStdin] = useState(defaultInput);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<RunCodeResult | null>(null);
  const [traceResult, setTraceResult] = useState<VerifyTestResult | null>(null);

  useEffect(() => {
    setEditableCode(initialCode);
    setStdin(defaultInput);
    setRunResult(null);
    setTraceResult(null);
    setError(null);
  }, [initialCode, defaultInput, language]);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    setRunResult(null);
    setTraceResult(null);

    try {
      if (capability === 'trace-only') {
        const inputToTrace = stdin.trim() || defaultInput.trim() || 'Default sample input';
        const data = await fetchApiJson<VerifyTestResult>('/api/verify-test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            problemTitle,
            language,
            solutionName,
            code: editableCode,
            input: inputToTrace,
          }),
        });
        setTraceResult(data);
      } else {
        const result = await executeCode(language, editableCode, stdin);
        setRunResult(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Execution failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0F1621] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
          <Terminal className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
          <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
            {capability === 'trace-only' ? 'Dry-run simulator' : 'Sandbox runner'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {capability === 'trace-only'
              ? `${languageLabel} compiler isn't installed here — simulates step-by-step`
              : runtimeLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {editableCode !== initialCode && (
            <button
              type="button"
              onClick={() => setEditableCode(initialCode)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset code</span>
            </button>
          )}
          <button
            type="button"
            disabled={running || !editableCode.trim()}
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {running ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{capability === 'trace-only' ? 'Simulating' : 'Running'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{capability === 'trace-only' ? 'Simulate run' : 'Run code'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1.5">
            Editable scratchpad (does not modify the saved solution)
          </label>
          <textarea
            value={editableCode}
            onChange={(e) => setEditableCode(e.target.value)}
            spellCheck={false}
            rows={10}
            className="w-full font-mono text-[12.5px] leading-relaxed p-3 rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#0F172A] dark:text-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1.5">
            {capability === 'trace-only'
              ? 'Input values to trace'
              : 'Standard input (stdin, optional)'}
          </label>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            rows={2}
            placeholder={
              capability === 'trace-only'
                ? 'Example: nums = [2, 7, 11, 15], target = 9'
                : 'Optional lines passed to stdin / readline()'
            }
            className="w-full font-mono text-xs p-2.5 rounded-md border border-[#DCE1E8] dark:border-[#2A374C] bg-[#F8F9FB] dark:bg-[#0C1118] text-[#0F172A] dark:text-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="px-3.5 py-2.5 text-xs rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#5C2629] dark:bg-[#2A1517] dark:text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        {runResult && (
          <div className="pt-3 border-t border-[#EEF1F5] dark:border-[#202A38] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  runResult.exitCode === 0 && !runResult.timedOut
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : 'text-[#B91C1C] dark:text-[#F87171]'
                }`}
              >
                {runResult.exitCode === 0 && !runResult.timedOut ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                {runResult.timedOut
                  ? 'Timed out'
                  : runResult.exitCode === 0
                    ? 'Exited cleanly'
                    : `Exit code ${runResult.exitCode ?? 'error'}`}
              </span>
              <span className="font-mono text-[#64748B] dark:text-[#8292A8] tabular-nums">
                {runResult.durationMs} ms · {runResult.runtime}
              </span>
            </div>

            {runResult.stdout ? (
              <div>
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#8292A8] mb-1">
                  Output (stdout)
                </p>
                <pre className="font-mono text-xs p-3 rounded-md bg-[#0F172A] text-[#F1F5F9] overflow-x-auto whitespace-pre-wrap">
                  {runResult.stdout}
                </pre>
              </div>
            ) : !runResult.stderr ? (
              <p className="text-xs text-[#64748B] dark:text-[#8292A8]">
                Program finished with no printed output. Add a print/console.log call with a sample
                argument above and click Run code again.
              </p>
            ) : null}

            {runResult.stderr && (
              <div>
                <p className="text-[11px] font-medium text-[#B91C1C] dark:text-[#F87171] mb-1">
                  Errors (stderr)
                </p>
                <pre className="font-mono text-xs p-3 rounded-md bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] dark:bg-[#2A1517] dark:text-[#FCA5A5] dark:border-[#5C2629] overflow-x-auto whitespace-pre-wrap">
                  {runResult.stderr}
                </pre>
              </div>
            )}

            {runResult.truncated && (
              <p className="text-[11px] text-[#B45309] dark:text-[#FBBF24]">
                Output was truncated at 64 KB.
              </p>
            )}
          </div>
        )}

        {traceResult && (
          <div className="pt-3 border-t border-[#EEF1F5] dark:border-[#202A38] space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#2563EB] dark:text-[#60A5FA]">
                Simulated output:
              </span>
              <code className="font-mono text-[#0F172A] dark:text-[#F1F5F9]">
                {traceResult.actualOutput}
              </code>
            </div>
            <p className="text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              {traceResult.explanation}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
