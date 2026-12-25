export type ProgrammingLanguage =
  | 'java'
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'cpp'
  | 'csharp'
  | 'go'
  | 'rust'
  | 'kotlin'
  | 'swift'
  | 'c'
  | 'sql';

export type SolutionStyle =
  | 'balanced'
  | 'interview'
  | 'clean'
  | 'memory';

export interface ComplexityInfo {
  timeBest: string;
  timeAverage: string;
  timeWorst: string;
  timeReason: string;
  spaceAuxiliary: string;
  spaceReason: string;
  readabilityRating: string;
  bestFor: string;
}

export interface ExecutionVariable {
  name: string;
  value: string;
  changed: boolean;
}

export interface ExecutionStep {
  stepNumber: number;
  lineNumber: number;
  stageId: string;
  codeSnippet: string;
  description: string;
  variables: ExecutionVariable[];
  stateNote: string;
}

export interface FlowStage {
  id: string;
  label: string;
  kind: 'start' | 'process' | 'decision' | 'loop' | 'return';
  detail: string;
}

export interface ExecutionTrace {
  sampleInput: string;
  expectedOutput: string;
  flowStages: FlowStage[];
  steps: ExecutionStep[];
}

export interface SolutionItem {
  id: string;
  name: string;
  approachType: string;
  summary: string;
  keyIdea: string;
  code: string;
  stepByStepExplanation: string[];
  pros: string[];
  cons: string[];
  whenToUse: string;
  edgeCasesHandled: string[];
  complexity: ComplexityInfo;
  executionTrace: ExecutionTrace;
}

export interface TestCaseItem {
  id: string;
  name: string;
  category: 'Standard' | 'Edge Case' | 'Boundary' | 'Performance';
  input: string;
  expectedOutput: string;
  explanation: string;
}

export interface SolutionQAItem {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface SolveResult {
  id: string;
  groupKey?: string;
  createdAt: string;
  problemTitle: string;
  problemPrompt: string;
  problemSummary: string;
  language: ProgrammingLanguage;
  languageLabel: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  comparisonSummary: string;
  solutions: SolutionItem[];
  testCases: TestCaseItem[];
  bookmarked?: boolean;
  solutionNotes?: Record<string, string>;
  solutionQA?: Record<string, SolutionQAItem[]>;
}

export interface VerifyTestResult {
  input: string;
  actualOutput: string;
  expectedOutput?: string;
  status: 'Passed' | 'Failed' | 'Traced';
  explanation: string;
  steps: {
    stepNumber: number;
    description: string;
    state: string;
  }[];
}

export interface SolveRequestBody {
  problem: string;
  language: ProgrammingLanguage;
  solutionCount: number;
  style: SolutionStyle;
}

export interface VerifyTestRequestBody {
  problemTitle: string;
  language: ProgrammingLanguage;
  solutionName: string;
  code: string;
  input: string;
  expectedOutput?: string;
}

export interface GenerateTestsRequestBody {
  problemTitle: string;
  problemSummary: string;
  language: ProgrammingLanguage;
  existingInputs: string[];
  count: number;
}

export interface AskSolutionRequestBody {
  problemTitle: string;
  language: ProgrammingLanguage;
  solutionName: string;
  code: string;
  question: string;
  history?: { question: string; answer: string }[];
}

export interface AskSolutionResponse {
  answer: string;
}

export interface RunCodeRequestBody {
  language: ProgrammingLanguage;
  code: string;
  stdin?: string;
}

export interface RunCodeResult {
  mode: 'sandbox-worker' | 'sandbox-server';
  runtime: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  truncated?: boolean;
}

