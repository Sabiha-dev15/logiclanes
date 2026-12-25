import { useMemo, useState } from 'react';
import type { SolveResult } from '../../shared/types';
import {
  classifyBigO,
  estimateOperations,
  formatOps,
  getComplexityTone,
} from '../utils/complexity';
import { CodeBlock } from './CodeBlock';

interface CompareViewProps {
  result: SolveResult;
}

const SERIES_COLORS = ['#2563EB', '#15803D', '#B45309', '#7C3AED'];

export function CompareView({ result }: CompareViewProps) {
  const [nValue, setNValue] = useState(1000);
  const [leftId, setLeftId] = useState(result.solutions[0]?.id ?? '');
  const [rightId, setRightId] = useState(
    result.solutions[result.solutions.length - 1]?.id ?? result.solutions[0]?.id ?? '',
  );

  const leftSol = result.solutions.find((s) => s.id === leftId) ?? result.solutions[0];
  const rightSol =
    result.solutions.find((s) => s.id === rightId) ??
    result.solutions[result.solutions.length - 1] ??
    result.solutions[0];

  const chartData = useMemo(() => {
    const xSamples = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
    const width = 620;
    const height = 220;
    const padL = 52;
    const padR = 20;
    const padT = 18;
    const padB = 34;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const series = result.solutions.map((sol, idx) => {
      const cls = classifyBigO(sol.complexity.timeWorst);
      const pts = xSamples.map((x) => ({ x, ops: estimateOperations(cls, x) }));
      return {
        id: sol.id,
        name: sol.name,
        notation: sol.complexity.timeWorst,
        cls,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        pts,
        currentOps: estimateOperations(cls, nValue),
      };
    });

    const maxLogOps = Math.max(
      2,
      ...series.flatMap((s) => s.pts.map((p) => Math.log10(Math.max(1, p.ops)))),
    );

    const xToSvg = (x: number) => {
      const idx = xSamples.indexOf(x);
      if (idx >= 0) return padL + (idx / (xSamples.length - 1)) * plotW;
      const logMin = Math.log10(10);
      const logMax = Math.log10(10000);
      const frac = Math.min(1, Math.max(0, (Math.log10(x) - logMin) / (logMax - logMin)));
      return padL + frac * plotW;
    };

    const yToSvg = (ops: number) => {
      const logOps = Math.log10(Math.max(1, ops));
      return padT + plotH - (logOps / maxLogOps) * plotH;
    };

    const markerX = xToSvg(nValue);

    return { width, height, padL, padR, padT, padB, maxLogOps, series, xToSvg, yToSvg, markerX };
  }, [result.solutions, nValue]);

  const toneClass = (notation: string) => {
    const tone = getComplexityTone(notation);
    if (tone === 'good') return 'text-[#15803D] dark:text-[#4ADE80]';
    if (tone === 'mid') return 'text-[#B45309] dark:text-[#FBBF24]';
    return 'text-[#B91C1C] dark:text-[#F87171]';
  };

  return (
    <div className="space-y-6">
      {/* Recommendation Banner */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
        <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
          Which approach should you pick?
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
          {result.comparisonSummary}
        </p>
      </div>

      {/* Complexity Matrix Table */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] dark:border-[#232E3E]">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Complexity matrix ({result.languageLabel})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EEF1F5] dark:border-[#202A38] bg-[#F8F9FB] dark:bg-[#0F1621] text-[#64748B] dark:text-[#8292A8]">
                <th className="px-5 py-3 font-medium">Approach</th>
                <th className="px-4 py-3 font-medium">Time (best)</th>
                <th className="px-4 py-3 font-medium">Time (average)</th>
                <th className="px-4 py-3 font-medium">Time (worst)</th>
                <th className="px-4 py-3 font-medium">Space (aux)</th>
                <th className="px-4 py-3 font-medium">Readability</th>
                <th className="px-5 py-3 font-medium">Best for</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1D2736]">
              {result.solutions.map((sol) => (
                <tr key={sol.id} className="hover:bg-[#FAFBFD] dark:hover:bg-[#17202E]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[#111827] dark:text-[#F1F5F9] text-[13px]">
                      {sol.name}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#8292A8]">
                      {sol.approachType}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                    {sol.complexity.timeBest}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                    {sol.complexity.timeAverage}
                  </td>
                  <td
                    className={`px-4 py-3 font-mono font-semibold tabular-nums ${toneClass(
                      sol.complexity.timeWorst,
                    )}`}
                  >
                    {sol.complexity.timeWorst}
                  </td>
                  <td
                    className={`px-4 py-3 font-mono font-medium tabular-nums ${toneClass(
                      sol.complexity.spaceAuxiliary,
                    )}`}
                  >
                    {sol.complexity.spaceAuxiliary}
                  </td>
                  <td className="px-4 py-3 text-[#475569] dark:text-[#CBD5E1]">
                    {sol.complexity.readabilityRating}
                  </td>
                  <td className="px-5 py-3 text-[#475569] dark:text-[#CBD5E1]">
                    {sol.complexity.bestFor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Growth Curve Chart */}
      <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Relative operation growth (log scale)
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#8292A8]">
              Drag input size n to inspect worst-case scaling differences across approaches.
            </p>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto sm:min-w-[220px]">
            <label htmlFor="n-slider" className="text-xs font-mono tabular-nums text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap shrink-0">
              n = {nValue.toLocaleString()}
            </label>
            <input
              id="n-slider"
              type="range"
              min={10}
              max={10000}
              step={10}
              value={nValue}
              onChange={(e) => setNValue(Number(e.target.value))}
              className="flex-1 sm:w-36 accent-[#2563EB] cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8">
            <svg
              viewBox={`0 0 ${chartData.width} ${chartData.height}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Asymptotic time complexity growth chart"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const logVal = frac * chartData.maxLogOps;
                const y =
                  chartData.padT +
                  (chartData.height - chartData.padT - chartData.padB) * (1 - frac);
                return (
                  <g key={frac}>
                    <line
                      x1={chartData.padL}
                      x2={chartData.width - chartData.padR}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-[#EEF1F5] dark:text-[#1E293B]"
                      strokeWidth={1}
                    />
                    <text
                      x={chartData.padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#64748B] dark:fill-[#8292A8] text-[10px] font-mono"
                    >
                      {formatOps(Math.pow(10, logVal))}
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              {[10, 100, 1000, 10000].map((tick) => (
                <text
                  key={tick}
                  x={chartData.xToSvg(tick)}
                  y={chartData.height - 10}
                  textAnchor="middle"
                  className="fill-[#64748B] dark:fill-[#8292A8] text-[10px] font-mono"
                >
                  {tick.toLocaleString()}
                </text>
              ))}

              {/* Active n vertical guide */}
              <line
                x1={chartData.markerX}
                x2={chartData.markerX}
                y1={chartData.padT}
                y2={chartData.height - chartData.padB}
                stroke="currentColor"
                className="text-[#94A3B8] dark:text-[#475569]"
                strokeDasharray="3 3"
                strokeWidth={1}
              />

              {/* Series paths */}
              {chartData.series.map((s) => {
                const pathD = s.pts
                  .map(
                    (p, idx) =>
                      `${idx === 0 ? 'M' : 'L'} ${chartData.xToSvg(p.x).toFixed(1)} ${chartData
                        .yToSvg(p.ops)
                        .toFixed(1)}`,
                  )
                  .join(' ');
                return (
                  <g key={s.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={chartData.markerX}
                      cy={chartData.yToSvg(s.currentOps)}
                      r={4}
                      fill={s.color}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="lg:col-span-4 space-y-2.5">
            {chartData.series.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 py-2 border-b border-[#F1F5F9] dark:border-[#1D2736] last:border-b-0"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                      {s.name}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8292A8]">
                      {s.notation}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9] shrink-0">
                  ~{formatOps(s.currentOps)} ops
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Side-by-Side Code Comparison */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Side-by-side code comparison
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              aria-label="Select left solution"
              value={leftSol?.id ?? ''}
              onChange={(e) => setLeftId(e.target.value)}
              className="bg-[#FFFFFF] dark:bg-[#131A24] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md px-2.5 py-1.5 font-medium text-[#111827] dark:text-[#F1F5F9]"
            >
              {result.solutions.map((s) => (
                <option key={s.id} value={s.id}>
                  Left: {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select right solution"
              value={rightSol?.id ?? ''}
              onChange={(e) => setRightId(e.target.value)}
              className="bg-[#FFFFFF] dark:bg-[#131A24] border border-[#DCE1E8] dark:border-[#2A374C] rounded-md px-2.5 py-1.5 font-medium text-[#111827] dark:text-[#F1F5F9]"
            >
              {result.solutions.map((s) => (
                <option key={s.id} value={s.id}>
                  Right: {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {leftSol && (
            <CodeBlock
              code={leftSol.code}
              language={result.language}
              fileName={`${result.problemTitle}_${leftSol.name}`}
              label={`${leftSol.name} · Time ${leftSol.complexity.timeWorst} · Space ${leftSol.complexity.spaceAuxiliary}`}
              maxHeightClass="max-h-[460px]"
            />
          )}
          {rightSol && (
            <CodeBlock
              code={rightSol.code}
              language={result.language}
              fileName={`${result.problemTitle}_${rightSol.name}`}
              label={`${rightSol.name} · Time ${rightSol.complexity.timeWorst} · Space ${rightSol.complexity.spaceAuxiliary}`}
              maxHeightClass="max-h-[460px]"
            />
          )}
        </div>
      </div>
    </div>
  );
}
