import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ExecutionTrace, SolveResult } from '../../shared/types';
import { fetchApiJson } from '../utils/api';
import { CodeBlock } from './CodeBlock';
import { DataStructureVisualizer } from './DataStructureVisualizer';

interface ExecutionFlowViewProps {
  result: SolveResult;
  activeSolutionId: string;
  onSelectSolution: (id: string) => void;
  onSaveTrace: (solutionId: string, trace: ExecutionTrace) => void;
}

const SPEED_OPTIONS = [
  { label: '0.5x', ms: 2200 },
  { label: '1x', ms: 1300 },
  { label: '2x', ms: 650 },
];

export function ExecutionFlowView({
  result,
  activeSolutionId,
  onSelectSolution,
  onSaveTrace,
}: ExecutionFlowViewProps) {
  const active =
    result.solutions.find((s) => s.id === activeSolutionId) ?? result.solutions[0];

  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1300);
  const [loadingTrace, setLoadingTrace] = useState(false);
  const [traceError, setTraceError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const steps = active?.executionTrace?.steps ?? [];
  const stages = active?.executionTrace?.flowStages ?? [];
  const hasTrace = steps.length > 0 && stages.length > 0;
  const currentStep = steps[stepIndex] ?? steps[0];

  // Reset trace position when switching solution or problem
  useEffect(() => {
    setStepIndex(0);
    setPlaying(false);
    setTraceError(null);
  }, [active?.id, result.id]);

  // Lazily load and cache execution trace when the selected solution has none yet
  useEffect(() => {
    if (!active || hasTrace) {
      setLoadingTrace(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    setLoadingTrace(true);
    setTraceError(null);

    fetchApiJson<ExecutionTrace>('/api/trace-solution', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        problemTitle: result.problemTitle,
        language: result.language,
        solutionName: active.name,
        code: active.code,
        sampleInput: active.executionTrace?.sampleInput ?? '',
      }),
    })
      .then((trace) => {
        if (cancelled) return;
        if (!Array.isArray(trace.steps) || trace.steps.length === 0) {
          setTraceError('Could not generate trace steps for this solution. Please retry.');
          return;
        }
        onSaveTrace(active.id, trace);
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) return;
        setTraceError(
          err instanceof Error ? err.message : 'Unable to build the execution trace right now.',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTrace(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [active?.id, hasTrace, retryTick, result.id, result.language, result.problemTitle, onSaveTrace]);

  // Playback timer
  useEffect(() => {
    if (!playing || steps.length <= 1) return;
    if (stepIndex >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, steps.length, speedMs]);

  const approachSwitcher = (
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
        const selected = sol.id === active?.id;
        return (
          <button
            key={sol.id}
            type="button"
            onClick={() => onSelectSolution(sol.id)}
            className={`min-w-0 w-full px-3 py-2 text-xs font-medium leading-snug text-left rounded-md transition-colors whitespace-normal break-words cursor-pointer ${
              selected
                ? 'bg-[#FFFFFF] dark:bg-[#1F2A3A] text-[#111827] dark:text-[#F8FAFC] shadow-xs'
                : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
            }`}
          >
            {sol.name}
          </button>
        );
      })}
    </div>
  );

  if (!active) {
    return (
      <div className="p-8 border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] text-center">
        <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
          No solution selected to trace.
        </p>
      </div>
    );
  }

  if (!hasTrace) {
    return (
      <div className="space-y-6">
        {approachSwitcher}
        <div className="p-10 border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] text-center space-y-3">
          {loadingTrace ? (
            <>
              <Loader2 className="w-6 h-6 mx-auto text-[#2563EB] dark:text-[#60A5FA] animate-spin" />
              <p className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                Building step-by-step trace for {active.name}…
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Once loaded, this trace is cached in your browser for instant replay.
              </p>
            </>
          ) : traceError ? (
            <>
              <p className="text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                {traceError}
              </p>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry trace</span>
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                No execution trace steps are available yet for this solution.
              </p>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Build trace</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const handleStageClick = (stageId: string) => {
    const matchIdx = steps.findIndex((s) => s.stageId === stageId);
    if (matchIdx >= 0) {
      setPlaying(false);
      setStepIndex(matchIdx);
    }
  };

  return (
    <div className="space-y-6">
      {/* Approach switcher + Sample Input/Output */}
      <div className="space-y-3">
        {approachSwitcher}

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569] dark:text-[#94A3B8]">
          <span>
            Input:{' '}
            <code className="font-mono text-[#111827] dark:text-[#F1F5F9]">
              {active.executionTrace.sampleInput}
            </code>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Output:{' '}
            <code className="font-mono font-medium text-[#15803D] dark:text-[#4ADE80]">
              {active.executionTrace.expectedOutput}
            </code>
          </span>
        </div>
      </div>

      {/* Visual Flowchart */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Execution flow diagram
          </h2>
          <span className="text-xs text-[#64748B] dark:text-[#8292A8]">
            Click any stage to jump to that step
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-stretch gap-2 overflow-x-auto pb-1">
          {stages.map((stage, idx) => {
            const isActive = stage.id === currentStep.stageId;
            const visited = steps
              .slice(0, stepIndex)
              .some((s) => s.stageId === stage.id);
            const hasStep = steps.some((s) => s.stageId === stage.id);

            return (
              <div
                key={stage.id}
                className="flex flex-col md:flex-row md:items-center gap-2 flex-1 w-full md:min-w-[155px]"
              >
                <button
                  type="button"
                  disabled={!hasStep}
                  onClick={() => handleStageClick(stage.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors h-full flex flex-col justify-between ${
                    hasStep ? 'cursor-pointer' : 'cursor-default opacity-65'
                  } ${
                    isActive
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#3B82F6] dark:bg-[#17253B]'
                      : visited
                        ? 'border-[#CBD5E1] bg-[#F8F9FB] dark:border-[#334155] dark:bg-[#0F1621]'
                        : 'border-[#E4E7EC] bg-[#FFFFFF] dark:border-[#232E3E] dark:bg-[#0C1118] hover:border-[#CBD5E1] dark:hover:border-[#334155]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-[#8292A8] mb-1">
                    <span className="capitalize">{stage.kind}</span>
                    <span className="font-mono tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <p
                    className={`text-[13px] font-semibold leading-snug ${
                      isActive
                        ? 'text-[#1D4ED8] dark:text-[#7AB3FF]'
                        : 'text-[#111827] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {stage.label}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    {stage.detail}
                  </p>
                </button>

                {idx < stages.length - 1 && (
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 self-center rotate-90 md:rotate-0 ${
                      visited || isActive
                        ? 'text-[#2563EB] dark:text-[#60A5FA]'
                        : 'text-[#CBD5E1] dark:text-[#334155]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Playback Toolbar */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIndex(0);
            }}
            title="Reset to step 1"
            className="p-2 rounded-md text-[#475569] hover:text-[#111827] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => {
              setPlaying(false);
              setStepIndex((prev) => Math.max(0, prev - 1));
            }}
            title="Previous step"
            className="p-2 rounded-md text-[#475569] hover:text-[#111827] hover:bg-[#F1F5F9] disabled:opacity-40 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (stepIndex >= steps.length - 1) {
                setStepIndex(0);
                setPlaying(true);
              } else {
                setPlaying((prev) => !prev);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{stepIndex >= steps.length - 1 ? 'Replay' : 'Play'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            disabled={stepIndex >= steps.length - 1}
            onClick={() => {
              setPlaying(false);
              setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
            }}
            title="Next step"
            className="p-2 rounded-md text-[#475569] hover:text-[#111827] hover:bg-[#F1F5F9] disabled:opacity-40 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1D2736] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Scrubber */}
        <div className="w-full sm:w-auto sm:flex-1 sm:min-w-[200px] flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={Math.max(0, steps.length - 1)}
            value={stepIndex}
            onChange={(e) => {
              setPlaying(false);
              setStepIndex(Number(e.target.value));
            }}
            aria-label="Execution step scrubber"
            className="w-full accent-[#2563EB] cursor-pointer"
          />
          <span className="font-mono text-xs tabular-nums text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap shrink-0">
            Step {stepIndex + 1} / {steps.length}
          </span>
        </div>

        {/* Speed */}
        <div className="flex items-center gap-1 p-0.5 bg-[#EEF1F5] dark:bg-[#0C1118] rounded-md">
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setSpeedMs(opt.ms)}
              className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer ${
                speedMs === opt.ms
                  ? 'bg-[#FFFFFF] text-[#111827] shadow-xs dark:bg-[#232E3E] dark:text-[#F8FAFC]'
                  : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Line-synced code + Variable watch */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <CodeBlock
            code={active.code}
            language={result.language}
            highlightLine={currentStep.lineNumber}
            label={`${result.languageLabel} · Executing line ${currentStep.lineNumber}`}
            maxHeightClass="max-h-[500px]"
          />
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* Active Step Narrative */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#8292A8] mb-2">
              <span className="font-mono tabular-nums">
                Step {currentStep.stepNumber} · Line {currentStep.lineNumber}
              </span>
              <span className="font-medium text-[#2563EB] dark:text-[#60A5FA]">
                {stages.find((s) => s.id === currentStep.stageId)?.label ?? currentStep.stageId}
              </span>
            </div>

            <pre className="font-mono text-xs bg-[#F8F9FB] dark:bg-[#0C1118] border border-[#E4E7EC] dark:border-[#232E3E] rounded-md px-3 py-2 text-[#0F172A] dark:text-[#E2E8F0] overflow-x-auto mb-3">
              {currentStep.codeSnippet}
            </pre>

            <p className="text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
              {currentStep.description}
            </p>

            {currentStep.stateNote && (
              <p className="mt-3 pt-3 border-t border-[#EEF1F5] dark:border-[#202A38] text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">State: </span>
                {currentStep.stateNote}
              </p>
            )}
          </div>

          <DataStructureVisualizer variables={currentStep.variables} />

          {/* Live Variable Watch Table */}
          <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E4E7EC] dark:border-[#232E3E] flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Variable state
              </h3>
              <span className="text-xs text-[#64748B] dark:text-[#8292A8] tabular-nums">
                {currentStep.variables.length} tracked
              </span>
            </div>

            {currentStep.variables.length === 0 ? (
              <p className="px-4 py-5 text-xs text-[#64748B] dark:text-[#8292A8]">
                No local variables initialized yet at this step.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EEF1F5] dark:border-[#202A38] text-[#64748B] dark:text-[#8292A8]">
                    <th className="px-4 py-2.5 font-medium">Variable</th>
                    <th className="px-4 py-2.5 font-medium">Value</th>
                    <th className="px-4 py-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="font-mono divide-y divide-[#F1F5F9] dark:divide-[#1D2736]">
                  {currentStep.variables.map((v) => (
                    <tr
                      key={v.name}
                      className={
                        v.changed
                          ? 'bg-[#EFF6FF]/70 dark:bg-[#17253B]/80'
                          : ''
                      }
                    >
                      <td className="px-4 py-2.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                        {v.name}
                      </td>
                      <td className="px-4 py-2.5 text-[#334155] dark:text-[#CBD5E1] break-all tabular-nums">
                        {v.value}
                      </td>
                      <td className="px-4 py-2.5 text-right font-sans text-[11px] whitespace-nowrap">
                        {v.changed ? (
                          <span className="font-medium text-[#2563EB] dark:text-[#60A5FA]">
                            Updated
                          </span>
                        ) : (
                          <span className="text-[#94A3B8] dark:text-[#64748B]">Unchanged</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
