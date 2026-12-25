import type { SolveResult } from '../../shared/types';
import { LANGUAGE_MAP } from './languages';

export type ComplexityClass =
  | 'O(1)'
  | 'O(log n)'
  | 'O(sqrt n)'
  | 'O(n)'
  | 'O(n log n)'
  | 'O(n^2)'
  | 'O(n^3)'
  | 'O(2^n)';

export function classifyBigO(notation: string): ComplexityClass {
  const s = notation.toLowerCase().replace(/\s+/g, '');
  if (s.includes('2^') || s.includes('2ⁿ') || s.includes('!') || s.includes('exp')) {
    return 'O(2^n)';
  }
  if (s.includes('n^3') || s.includes('n³') || s.includes('n*m*k')) {
    return 'O(n^3)';
  }
  if (
    s.includes('n^2') ||
    s.includes('n²') ||
    s.includes('n*m') ||
    s.includes('v*e') ||
    s.includes('n·m')
  ) {
    return 'O(n^2)';
  }
  if (
    s.includes('nlogn') ||
    s.includes('n*log') ||
    s.includes('nlog(n)') ||
    s.includes('klogn') ||
    s.includes('nlogk')
  ) {
    return 'O(n log n)';
  }
  if (s.includes('sqrt') || s.includes('√')) {
    return 'O(sqrt n)';
  }
  if (s.includes('log')) {
    return 'O(log n)';
  }
  if (s.includes('(1)') || s === 'o(1)' || s.includes('const')) {
    return 'O(1)';
  }
  return 'O(n)';
}

export function estimateOperations(cls: ComplexityClass, n: number): number {
  const safeN = Math.max(1, n);
  switch (cls) {
    case 'O(1)':
      return 1;
    case 'O(log n)':
      return Math.max(1, Math.log2(safeN));
    case 'O(sqrt n)':
      return Math.sqrt(safeN);
    case 'O(n)':
      return safeN;
    case 'O(n log n)':
      return safeN * Math.max(1, Math.log2(safeN));
    case 'O(n^2)':
      return safeN * safeN;
    case 'O(n^3)':
      return safeN * safeN * safeN;
    case 'O(2^n)':
      return Math.pow(2, Math.min(safeN, 26));
  }
}

export function formatOps(ops: number): string {
  if (ops >= 1_000_000_000) return `${(ops / 1_000_000_000).toFixed(1)}B`;
  if (ops >= 1_000_000) return `${(ops / 1_000_000).toFixed(1)}M`;
  if (ops >= 1_000) return `${(ops / 1_000).toFixed(1)}K`;
  return ops < 10 ? ops.toFixed(1).replace(/\.0$/, '') : Math.round(ops).toString();
}

export function getComplexityTone(notation: string): 'good' | 'mid' | 'heavy' {
  const cls = classifyBigO(notation);
  if (cls === 'O(1)' || cls === 'O(log n)' || cls === 'O(sqrt n)' || cls === 'O(n)') {
    return 'good';
  }
  if (cls === 'O(n log n)') {
    return 'mid';
  }
  return 'heavy';
}

export function buildMarkdownReport(result: SolveResult): string {
  const lang = LANGUAGE_MAP[result.language]?.label ?? result.languageLabel;
  const fence = result.language === 'cpp' ? 'cpp' : result.language;

  const lines: string[] = [
    `# ${result.problemTitle} (${lang})`,
    '',
    result.problemSummary,
    '',
    `- **Language:** ${lang}`,
    `- **Input:** ${result.inputFormat}`,
    `- **Output:** ${result.outputFormat}`,
    '',
    '## Complexity Comparison',
    '',
    '| Approach | Time (Avg) | Time (Worst) | Space (Aux) | Readability | Best For |',
    '| --- | --- | --- | --- | --- | --- |',
    ...result.solutions.map(
      (s) =>
        `| ${s.name} | \`${s.complexity.timeAverage}\` | \`${s.complexity.timeWorst}\` | \`${s.complexity.spaceAuxiliary}\` | ${s.complexity.readabilityRating} | ${s.complexity.bestFor} |`,
    ),
    '',
    `> ${result.comparisonSummary}`,
    '',
    '## Solutions',
    '',
  ];

  for (const sol of result.solutions) {
    lines.push(`### ${sol.name} (${sol.approachType})`);
    lines.push('');
    lines.push(sol.keyIdea);
    lines.push('');
    lines.push(`\`\`\`${fence}`);
    lines.push(sol.code);
    lines.push('```');
    lines.push('');
    lines.push('**Complexity**');
    lines.push(
      `- Time: Best \`${sol.complexity.timeBest}\`, Avg \`${sol.complexity.timeAverage}\`, Worst \`${sol.complexity.timeWorst}\` — ${sol.complexity.timeReason}`,
    );
    lines.push(`- Space: \`${sol.complexity.spaceAuxiliary}\` — ${sol.complexity.spaceReason}`);
    lines.push('');
    lines.push('**Step-by-step explanation**');
    sol.stepByStepExplanation.forEach((step, i) => lines.push(`${i + 1}. ${step}`));
    lines.push('');
  }

  lines.push('## Test Cases');
  lines.push('');
  lines.push('| Name | Category | Input | Expected Output | Explanation |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const tc of result.testCases) {
    lines.push(
      `| ${tc.name} | ${tc.category} | \`${tc.input}\` | \`${tc.expectedOutput}\` | ${tc.explanation} |`,
    );
  }

  return lines.join('\n');
}
