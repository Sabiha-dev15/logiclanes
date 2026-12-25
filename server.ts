import { spawn } from 'child_process';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import type {
  AskSolutionRequestBody,
  GenerateTestsRequestBody,
  ProgrammingLanguage,
  RunCodeRequestBody,
  RunCodeResult,
  SolutionStyle,
  SolveRequestBody,
  SolveResult,
  TestCaseItem,
  VerifyTestRequestBody,
  VerifyTestResult,
} from './shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.5-flash-lite';

const LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  java: 'Java',
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  cpp: 'C++',
  csharp: 'C#',
  go: 'Go',
  rust: 'Rust',
  kotlin: 'Kotlin',
  swift: 'Swift',
  c: 'C',
  sql: 'SQL',
};

const STYLE_INSTRUCTIONS: Record<SolutionStyle, string> = {
  balanced:
    'Provide a clear progression from the simplest intuitive approach to intermediate improvements and the most optimal time/space solution.',
  interview:
    'Focus on approaches commonly expected in technical coding interviews, clearly contrasting naive baseline vs optimal pattern with edge cases emphasized.',
  clean:
    'Prioritize readable, idiomatic, production-grade code using standard library helpers, modular naming, and defensive checks alongside an optimal baseline.',
  memory:
    'Emphasize low auxiliary memory usage, in-place transformations, iterative over recursive approaches where applicable, and contrast against time-optimized trade-offs.',
};

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function parseJsonResponse<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '').trim();
  if (!cleaned) {
    throw new Error('The model returned an empty response.');
  }
  const stripped = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped) as T;
}

function getFriendlyError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        'GEMINI_API_KEY is not configured. Please check the Settings > Secrets panel and try again.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'The configured API key was rejected or lacks permission. Please verify it in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'API rate limit or quota reached. Please wait a moment and try again, or check your billing-enabled key in Settings > Secrets.',
    };
  }
  if (lower.includes('json') || lower.includes('unexpected token')) {
    return {
      status: 502,
      message:
        'Received an incomplete structured response while generating solutions. Please retry your request.',
    };
  }
  return {
    status: 500,
    message: rawMessage || 'Unable to generate solutions right now. Please try again.',
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isRetryable =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('unavailable') ||
        msg.includes('timeout') ||
        msg.includes('econnreset');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

const SOLVE_SCHEMA = {
  type: 'object',
  properties: {
    problemTitle: { type: 'string', description: 'Concise natural title for the problem.' },
    problemSummary: {
      type: 'string',
      description: 'Clear 1-2 sentence restatement of what the program needs to achieve.',
    },
    inputFormat: { type: 'string', description: 'Description of input format and types.' },
    outputFormat: { type: 'string', description: 'Description of expected output format.' },
    constraints: {
      type: 'array',
      items: { type: 'string' },
      description: 'Key assumptions and input constraints (3-5 items).',
    },
    comparisonSummary: {
      type: 'string',
      description: 'Practical 2-3 sentence guidance on which solution to pick and why.',
    },
    solutions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Unique short slug like sol-1, sol-2.' },
          name: {
            type: 'string',
            description: 'Editorial numbered title, e.g. "01. Nested Loop Search".',
          },
          approachType: {
            type: 'string',
            description:
              'Short category label like Brute Force, Two Pointers, Hash Map, Dynamic Programming, Optimal, or Idiomatic.',
          },
          summary: { type: 'string', description: 'One concise sentence summarizing the method.' },
          keyIdea: {
            type: 'string',
            description: 'The core algorithmic intuition behind this approach (2-3 sentences).',
          },
          code: {
            type: 'string',
            description:
              'Complete, clean, compilable source code strictly in the requested language with standard indentation (2 or 4 spaces) and no markdown backticks.',
          },
          stepByStepExplanation: {
            type: 'array',
            items: { type: 'string' },
            description: 'Ordered plain-English steps explaining how this solution works.',
          },
          pros: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 specific strengths of this approach.',
          },
          cons: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 specific trade-offs or drawbacks.',
          },
          whenToUse: {
            type: 'string',
            description: 'Concrete scenario where this approach is preferable.',
          },
          edgeCasesHandled: {
            type: 'array',
            items: { type: 'string' },
            description: 'Edge cases explicitly handled by this code.',
          },
          complexity: {
            type: 'object',
            properties: {
              timeBest: { type: 'string', description: 'Best-case Big-O, e.g. O(n).' },
              timeAverage: { type: 'string', description: 'Average-case Big-O.' },
              timeWorst: { type: 'string', description: 'Worst-case Big-O.' },
              timeReason: {
                type: 'string',
                description: 'Concrete explanation of why time complexity has these bounds.',
              },
              spaceAuxiliary: {
                type: 'string',
                description: 'Auxiliary space Big-O (excluding output if standard).',
              },
              spaceReason: {
                type: 'string',
                description: 'Concrete explanation of memory structures or call stack used.',
              },
              readabilityRating: {
                type: 'string',
                description: 'Short label: High, Moderate, or Dense.',
              },
              bestFor: {
                type: 'string',
                description: 'Short phrase like Small inputs, Production, Interviews, Low memory.',
              },
            },
            required: [
              'timeBest',
              'timeAverage',
              'timeWorst',
              'timeReason',
              'spaceAuxiliary',
              'spaceReason',
              'readabilityRating',
              'bestFor',
            ],
          },
          executionTrace: {
            type: 'object',
            properties: {
              sampleInput: { type: 'string', description: 'Concrete small sample input.' },
              expectedOutput: { type: 'string', description: 'Result produced on sampleInput.' },
            },
            required: ['sampleInput', 'expectedOutput'],
          },
        },
        required: [
          'id',
          'name',
          'approachType',
          'summary',
          'keyIdea',
          'code',
          'stepByStepExplanation',
          'pros',
          'cons',
          'whenToUse',
          'edgeCasesHandled',
          'complexity',
          'executionTrace',
        ],
      },
    },
    testCases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Standard', 'Edge Case', 'Boundary', 'Performance'],
          },
          input: { type: 'string' },
          expectedOutput: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['id', 'name', 'category', 'input', 'expectedOutput', 'explanation'],
      },
      description: '5 thorough test cases covering Standard, Edge Case, Boundary, and Performance.',
    },
  },
  required: [
    'problemTitle',
    'problemSummary',
    'inputFormat',
    'outputFormat',
    'constraints',
    'comparisonSummary',
    'solutions',
    'testCases',
  ],
};

const TRACE_SCHEMA = {
  type: 'object',
  properties: {
    sampleInput: { type: 'string', description: 'Concrete small input traced below.' },
    expectedOutput: { type: 'string', description: 'Result produced on sampleInput.' },
    flowStages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Short ID like start, init, loop, check, return.' },
          label: { type: 'string', description: 'Short 2-4 word node label.' },
          kind: {
            type: 'string',
            enum: ['start', 'process', 'decision', 'loop', 'return'],
          },
          detail: { type: 'string', description: 'Concise 1-sentence description of this stage.' },
        },
        required: ['id', 'label', 'kind', 'detail'],
      },
      description: '4 to 5 high-level flowchart stages in execution order.',
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'integer' },
          lineNumber: {
            type: 'integer',
            description: 'Exact 1-based line number in this solution code string.',
          },
          stageId: {
            type: 'string',
            description: 'Matches one id in flowStages.',
          },
          codeSnippet: {
            type: 'string',
            description: 'Exact trimmed line of code executing at this step.',
          },
          description: {
            type: 'string',
            description: 'Clear explanation of what happens during this step.',
          },
          variables: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                value: { type: 'string' },
                changed: { type: 'boolean' },
              },
              required: ['name', 'value', 'changed'],
            },
          },
          stateNote: {
            type: 'string',
            description: 'Short note summarizing key data structure state or condition check.',
          },
        },
        required: [
          'stepNumber',
          'lineNumber',
          'stageId',
          'codeSnippet',
          'description',
          'variables',
          'stateNote',
        ],
      },
      description: '6 to 10 faithful execution trace steps walking through sampleInput.',
    },
  },
  required: ['sampleInput', 'expectedOutput', 'flowStages', 'steps'],
};

const VERIFY_SCHEMA = {
  type: 'object',
  properties: {
    actualOutput: { type: 'string', description: 'Exact return value or output produced.' },
    matchesExpected: {
      type: 'boolean',
      description: 'Whether actualOutput semantically matches expectedOutput (true if none provided).',
    },
    explanation: {
      type: 'string',
      description: 'Clear summary of how the code produced this output for the given input.',
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'integer' },
          description: { type: 'string' },
          state: { type: 'string' },
        },
        required: ['stepNumber', 'description', 'state'],
      },
      description: 'Concise 4 to 8 trace steps on this input.',
    },
  },
  required: ['actualOutput', 'matchesExpected', 'explanation', 'steps'],
};

const MORE_TESTS_SCHEMA = {
  type: 'object',
  properties: {
    testCases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Standard', 'Edge Case', 'Boundary', 'Performance'],
          },
          input: { type: 'string' },
          expectedOutput: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['id', 'name', 'category', 'input', 'expectedOutput', 'explanation'],
      },
    },
  },
  required: ['testCases'],
};

function sanitizeLineNumbers(result: SolveResult): SolveResult {
  const fixedSolutions = result.solutions.map((sol, idx) => {
    const lines = sol.code.split('\n');
    const maxLine = Math.max(1, lines.length);
    const stageIds = new Set(sol.executionTrace.flowStages.map((s) => s.id));
    const fallbackStage = sol.executionTrace.flowStages[0]?.id ?? 'start';

    const steps = sol.executionTrace.steps.map((step, sIdx) => {
      const clampedLine = Math.min(maxLine, Math.max(1, Number(step.lineNumber) || 1));
      const matchedStage = stageIds.has(step.stageId) ? step.stageId : fallbackStage;
      return {
        ...step,
        stepNumber: sIdx + 1,
        lineNumber: clampedLine,
        stageId: matchedStage,
        codeSnippet: step.codeSnippet || lines[clampedLine - 1]?.trim() || '',
      };
    });

    return {
      ...sol,
      id: sol.id || `sol-${idx + 1}`,
      executionTrace: {
        ...sol.executionTrace,
        steps,
      },
    };
  });

  return {
    ...result,
    solutions: fixedSolutions,
    testCases: result.testCases.map((tc, idx) => ({
      ...tc,
      id: tc.id || `tc-${idx + 1}`,
    })),
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/solve', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<SolveRequestBody>;
    const problem = typeof body.problem === 'string' ? body.problem.trim() : '';
    const language = body.language && body.language in LANGUAGE_LABELS ? body.language : 'java';
    const solutionCount = Math.min(4, Math.max(2, Number(body.solutionCount) || 3));
    const style: SolutionStyle =
      body.style && body.style in STYLE_INSTRUCTIONS ? body.style : 'balanced';

    if (!problem || problem.length < 4) {
      res.status(400).json({ error: 'Please enter a coding problem or paste a program to analyze.' });
      return;
    }
    if (problem.length > 10000) {
      res.status(400).json({ error: 'Problem description is too long. Please keep it under 10,000 characters.' });
      return;
    }

    const langLabel = LANGUAGE_LABELS[language];

    const systemInstruction = `You are a principal software engineer and algorithms educator.
CRITICAL LANGUAGE RULE: The user explicitly chose ${langLabel}. EVERY SINGLE solution in the "solutions" array MUST be written strictly and exclusively in idiomatic, compilable ${langLabel}. Never provide solutions in any other programming language, even if the user pasted code from another language or mentioned another language casually.

QUALITY RULES:
1. Return exactly ${solutionCount} genuinely DISTINCT algorithmic approaches (for example: brute force, intermediate improvement using sorting/hashing/pointers/memoization, and optimal or idiomatic standard-library approach).
2. ${STYLE_INSTRUCTIONS[style]}
3. Every code block must be complete, clean, runnable/compilable ${langLabel} with clear variable names and minimal essential comments. Do NOT wrap code in markdown fences (\`\`\`).
4. For Java, use standard imports when needed (e.g. java.util.*) and a clean class/method signature. For SQL, provide clean ANSI/PostgreSQL-compatible queries and explain index/execution plans in complexity.
5. Be mathematically accurate with Time (best/average/worst) and Auxiliary Space complexity analysis. Always explain WHY each bound holds.
6. For each solution's executionTrace, provide ONLY a crisp, small sampleInput and its expectedOutput (execution steps are loaded on demand).
7. Include 5 concise test cases covering Standard, Edge Case, Boundary, and Performance scenarios.
8. Use clear, plain editorial English. Never use fake version tags or comment syntax prefixes like "// 01" in titles.`;

    const prompt = `Target Language: ${langLabel} ONLY (strictly no other language)
Number of distinct solutions required: ${solutionCount}
Focus: ${style}

User problem or code:
${problem}`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SOLVE_SCHEMA,
        },
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
    );

    const parsed = parseJsonResponse<Omit<SolveResult, 'id' | 'createdAt' | 'problemPrompt' | 'language' | 'languageLabel'>>(
      interaction.output_text,
    );

    if (!Array.isArray(parsed.solutions) || parsed.solutions.length === 0) {
      throw new Error('Could not generate valid solutions for that prompt.');
    }

    const normalizedSolutions = parsed.solutions.map((sol) => ({
      ...sol,
      executionTrace: {
        sampleInput: sol.executionTrace?.sampleInput ?? '',
        expectedOutput: sol.executionTrace?.expectedOutput ?? '',
        flowStages: Array.isArray(sol.executionTrace?.flowStages)
          ? sol.executionTrace.flowStages
          : [],
        steps: Array.isArray(sol.executionTrace?.steps) ? sol.executionTrace.steps : [],
      },
    }));

    const fullResult: SolveResult = sanitizeLineNumbers({
      id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      problemPrompt: problem,
      language,
      languageLabel: langLabel,
      problemTitle: parsed.problemTitle,
      problemSummary: parsed.problemSummary,
      inputFormat: parsed.inputFormat,
      outputFormat: parsed.outputFormat,
      constraints: Array.isArray(parsed.constraints) ? parsed.constraints : [],
      comparisonSummary: parsed.comparisonSummary ?? '',
      solutions: normalizedSolutions,
      testCases: Array.isArray(parsed.testCases) ? parsed.testCases : [],
      bookmarked: false,
    });

    res.json(fullResult);
  } catch (err) {
    const friendly = getFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

app.post('/api/verify-test', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<VerifyTestRequestBody>;
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const input = typeof body.input === 'string' ? body.input.trim() : '';
    const expectedOutput =
      typeof body.expectedOutput === 'string' ? body.expectedOutput.trim() : '';
    const language = body.language && body.language in LANGUAGE_LABELS ? body.language : 'java';
    const langLabel = LANGUAGE_LABELS[language];

    if (!code || !input) {
      res.status(400).json({ error: 'Both solution code and a test input are required.' });
      return;
    }

    const systemInstruction = `You are a careful code execution tracer. Mentally execute the provided ${langLabel} solution step by step on the exact custom input given. Report the EXACT output the code actually produces (including edge-case bugs or exceptions if any), do not guess. Compare semantically with expectedOutput if one is provided.`;

    const prompt = `Problem: ${body.problemTitle ?? 'Program'}
Language: ${langLabel}
Solution: ${body.solutionName ?? 'Selected approach'}

Code:
${code}

Custom Test Input:
${input}
${expectedOutput ? `\nExpected Output:\n${expectedOutput}` : '\nExpected Output: (none provided — trace only)'}`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VERIFY_SCHEMA,
        },
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
    );

    const parsed = parseJsonResponse<{
      actualOutput: string;
      matchesExpected: boolean;
      explanation: string;
      steps: { stepNumber: number; description: string; state: string }[];
    }>(interaction.output_text);

    const status: VerifyTestResult['status'] = expectedOutput
      ? parsed.matchesExpected
        ? 'Passed'
        : 'Failed'
      : 'Traced';

    const result: VerifyTestResult = {
      input,
      actualOutput: parsed.actualOutput,
      expectedOutput: expectedOutput || undefined,
      status,
      explanation: parsed.explanation,
      steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    };

    res.json(result);
  } catch (err) {
    const friendly = getFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

app.post('/api/generate-tests', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<GenerateTestsRequestBody>;
    const problemTitle = typeof body.problemTitle === 'string' ? body.problemTitle.trim() : '';
    const problemSummary =
      typeof body.problemSummary === 'string' ? body.problemSummary.trim() : '';
    const language = body.language && body.language in LANGUAGE_LABELS ? body.language : 'java';
    const count = Math.min(6, Math.max(2, Number(body.count) || 4));
    const existingInputs = Array.isArray(body.existingInputs) ? body.existingInputs.slice(0, 20) : [];

    if (!problemTitle && !problemSummary) {
      res.status(400).json({ error: 'Problem context is required to generate test cases.' });
      return;
    }

    const prompt = `Problem: ${problemTitle}
Summary: ${problemSummary}
Language: ${LANGUAGE_LABELS[language]}

Generate ${count} NEW tricky, non-duplicate test cases (focus on corner cases, duplicates, negative values, empty inputs, single element, or large boundary scenarios depending on the problem).
Avoid repeating these existing inputs:
${existingInputs.map((x) => `- ${x}`).join('\n')}`;

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are a thorough QA engineer designing deterministic test cases for algorithms. Ensure every expectedOutput is exact and unambiguous.',
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MORE_TESTS_SCHEMA,
        },
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
    );

    const parsed = parseJsonResponse<{ testCases: TestCaseItem[] }>(interaction.output_text);
    const stamped = (parsed.testCases ?? []).map((tc, i) => ({
      ...tc,
      id: `tc-extra-${Date.now()}-${i}`,
    }));

    res.json({ testCases: stamped });
  } catch (err) {
    const friendly = getFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

const MAX_CODE_LENGTH = 20_000;
const MAX_STDIN_LENGTH = 10_000;
const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 6_000;
const RUN_TIMEOUT_MS = 3_000;
const MAX_CONCURRENT_RUNS = 2;
let activeRuns = 0;

function runSubprocess(
  command: string,
  args: string[],
  options: { cwd: string; stdin?: string; timeoutMs: number },
): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean; truncated: boolean }> {
  return new Promise((resolve, reject) => {
    const safeEnv: NodeJS.ProcessEnv = {
      PATH: '/usr/local/bin:/usr/bin:/bin',
      HOME: options.cwd,
      TMPDIR: options.cwd,
      PYTHONDONTWRITEBYTECODE: '1',
      NODE_NO_WARNINGS: '1',
    };

    const child = spawn(command, args, {
      cwd: options.cwd,
      env: safeEnv,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdoutBytes = 0;
    let stderrBytes = 0;
    let truncated = false;
    let timedOut = false;
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, options.timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stdoutBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stdoutChunks.push(slice);
        stdoutBytes += slice.length;
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        const remaining = MAX_OUTPUT_BYTES - stderrBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stderrChunks.push(slice);
        stderrBytes += slice.length;
        if (chunk.length > remaining) truncated = true;
      } else {
        truncated = true;
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        stdout: Buffer.concat(stdoutChunks).toString('utf8'),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
        exitCode: code,
        timedOut,
        truncated,
      });
    });

    if (options.stdin) {
      child.stdin.write(options.stdin);
    }
    child.stdin.end();
  });
}

function resolveInsideDir(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedPath = path.resolve(resolvedBase, fileName);
  if (!resolvedPath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid execution path.');
  }
  return resolvedPath;
}

const SERVER_RUNNABLE = new Set<ProgrammingLanguage>(['python', 'c', 'cpp', 'typescript']);

app.post('/api/run-code', async (req: Request, res: Response) => {
  const body = req.body as Partial<RunCodeRequestBody>;
  const language = body.language;
  const code = typeof body.code === 'string' ? body.code : '';
  const stdin = typeof body.stdin === 'string' ? body.stdin : '';

  if (!language || !SERVER_RUNNABLE.has(language)) {
    res.status(400).json({
      error:
        'Live server execution is available for Python, TypeScript, C, and C++ (JavaScript runs directly in your browser sandbox).',
    });
    return;
  }
  if (!code.trim()) {
    res.status(400).json({ error: 'Please provide code to run.' });
    return;
  }
  if (code.length > MAX_CODE_LENGTH) {
    res.status(400).json({ error: `Code exceeds the ${MAX_CODE_LENGTH.toLocaleString()}-character limit.` });
    return;
  }
  if (stdin.length > MAX_STDIN_LENGTH) {
    res.status(400).json({ error: `Input exceeds the ${MAX_STDIN_LENGTH.toLocaleString()}-character limit.` });
    return;
  }
  if (activeRuns >= MAX_CONCURRENT_RUNS) {
    res.status(429).json({ error: 'The runner is busy right now. Please try again in a second.' });
    return;
  }

  activeRuns += 1;
  let tmpDir = '';
  const startedAt = Date.now();

  try {
    tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'logiclanes-run-'));
    let runRes: Awaited<ReturnType<typeof runSubprocess>>;
    let runtime = '';

    if (language === 'python') {
      const file = resolveInsideDir(tmpDir, 'main.py');
      await fs.promises.writeFile(file, code, 'utf8');
      runtime = 'Python 3.11';
      runRes = await runSubprocess(
        'prlimit',
        ['--cpu=3', '--fsize=1048576', '--as=268435456', 'python3', '-I', file],
        { cwd: tmpDir, stdin, timeoutMs: RUN_TIMEOUT_MS },
      );
    } else if (language === 'typescript') {
      const file = resolveInsideDir(tmpDir, 'main.ts');
      await fs.promises.writeFile(file, code, 'utf8');
      runtime = 'Node.js 22 (TypeScript)';
      runRes = await runSubprocess(
        'prlimit',
        ['--cpu=3', '--fsize=1048576', 'node', '--experimental-strip-types', file],
        { cwd: tmpDir, stdin, timeoutMs: RUN_TIMEOUT_MS },
      );
    } else {
      const isCpp = language === 'cpp';
      const srcFile = resolveInsideDir(tmpDir, isCpp ? 'main.cpp' : 'main.c');
      const binFile = resolveInsideDir(tmpDir, 'program');
      await fs.promises.writeFile(srcFile, code, 'utf8');
      runtime = isCpp ? 'g++ (C++17)' : 'gcc (C11)';

      const compiler = isCpp ? 'g++' : 'gcc';
      const compileArgs = isCpp
        ? ['-std=c++17', '-O1', '-pipe', srcFile, '-o', binFile]
        : ['-std=c11', '-O1', '-pipe', srcFile, '-o', binFile];

      const compileRes = await runSubprocess(compiler, compileArgs, {
        cwd: tmpDir,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });

      if (compileRes.timedOut || compileRes.exitCode !== 0) {
        const result: RunCodeResult = {
          mode: 'sandbox-server',
          runtime,
          stdout: '',
          stderr: compileRes.timedOut
            ? 'Compilation timed out.'
            : compileRes.stderr || 'Compilation failed.',
          exitCode: compileRes.exitCode,
          timedOut: compileRes.timedOut,
          durationMs: Date.now() - startedAt,
          truncated: compileRes.truncated,
        };
        res.json(result);
        return;
      }

      runRes = await runSubprocess(
        'prlimit',
        ['--cpu=3', '--fsize=1048576', '--as=268435456', binFile],
        { cwd: tmpDir, stdin, timeoutMs: RUN_TIMEOUT_MS },
      );
    }

    const result: RunCodeResult = {
      mode: 'sandbox-server',
      runtime,
      stdout: runRes.stdout,
      stderr: runRes.timedOut
        ? (runRes.stderr ? `${runRes.stderr}\n` : '') + 'Execution timed out after 3s.'
        : runRes.stderr,
      exitCode: runRes.exitCode,
      timedOut: runRes.timedOut,
      durationMs: Date.now() - startedAt,
      truncated: runRes.truncated,
    };

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to execute code right now.';
    res.status(500).json({ error: message });
  } finally {
    activeRuns = Math.max(0, activeRuns - 1);
    if (tmpDir) {
      await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
});

app.post('/api/ask-solution', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<AskSolutionRequestBody>;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const language = body.language && body.language in LANGUAGE_LABELS ? body.language : 'java';
    const langLabel = LANGUAGE_LABELS[language];

    if (!question || question.length < 2) {
      res.status(400).json({ error: 'Please enter a follow-up question.' });
      return;
    }
    if (!code) {
      res.status(400).json({ error: 'Active solution code is required.' });
      return;
    }

    const priorHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const transcript = priorHistory
      .map((item) => `Q: ${item.question}\nA: ${item.answer}`)
      .join('\n\n');

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: `You are a concise, clear coding tutor answering a follow-up question about a ${langLabel} solution. Keep any code examples strictly in ${langLabel}. Answer directly in plain prose with short paragraphs or a compact example when helpful (no markdown headings).`,
        input: `Problem: ${body.problemTitle ?? 'Program'}
Solution: ${body.solutionName ?? 'Selected approach'}
Language: ${langLabel}

Code:
${code}
${transcript ? `\nPrevious Q&A:\n${transcript}\n` : ''}
User question:
${question}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
    );

    const answer = interaction.output_text?.trim() || 'No answer was returned. Please try rephrasing your question.';
    res.json({ answer });
  } catch (err) {
    const friendly = getFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

app.post('/api/trace-solution', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      problemTitle?: string;
      language?: ProgrammingLanguage;
      solutionName?: string;
      code?: string;
      sampleInput?: string;
    };
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const language = body.language && body.language in LANGUAGE_LABELS ? body.language : 'java';
    const langLabel = LANGUAGE_LABELS[language];

    if (!code) {
      res.status(400).json({ error: 'Solution code is required to build an execution trace.' });
      return;
    }

    const lines = code.split('\n');
    const numberedCode = lines.map((line, i) => `${i + 1}: ${line}`).join('\n');

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You produce faithful, concise step-by-step execution traces for algorithms. Every step lineNumber must match the numbered code line provided, and stageId must match one id in flowStages. Keep arrays formatted as JSON-like brackets (e.g. [2, 7, 11, 15]) and maps as {key: val} so the visualizer can render them.',
        input: `Problem: ${body.problemTitle ?? 'Program'}
Language: ${langLabel}
Solution: ${body.solutionName ?? 'Approach'}
Preferred sample input: ${body.sampleInput?.trim() || 'Choose a tiny illustrative input'}

Numbered code:
${numberedCode}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TRACE_SCHEMA,
        },
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
    );

    const parsed = parseJsonResponse<{
      sampleInput: string;
      expectedOutput: string;
      flowStages: { id: string; label: string; kind: 'start' | 'process' | 'decision' | 'loop' | 'return'; detail: string }[];
      steps: {
        stepNumber: number;
        lineNumber: number;
        stageId: string;
        codeSnippet: string;
        description: string;
        variables: { name: string; value: string; changed: boolean }[];
        stateNote: string;
      }[];
    }>(interaction.output_text);

    const maxLine = Math.max(1, lines.length);
    const stageIds = new Set((parsed.flowStages ?? []).map((s) => s.id));
    const fallbackStage = parsed.flowStages?.[0]?.id ?? 'start';

    const cleanTrace = {
      sampleInput: parsed.sampleInput || body.sampleInput || '',
      expectedOutput: parsed.expectedOutput || '',
      flowStages: parsed.flowStages ?? [],
      steps: (parsed.steps ?? []).map((step, idx) => {
        const clampedLine = Math.min(maxLine, Math.max(1, Number(step.lineNumber) || 1));
        return {
          ...step,
          stepNumber: idx + 1,
          lineNumber: clampedLine,
          stageId: stageIds.has(step.stageId) ? step.stageId : fallbackStage,
          codeSnippet: step.codeSnippet || lines[clampedLine - 1]?.trim() || '',
        };
      }),
    };

    res.json(cleanTrace);
  } catch (err) {
    const friendly = getFriendlyError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// Return JSON (never HTML) for unknown /api routes or Express body-parser errors
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(
  (
    err: Error & { status?: number; type?: string },
    req: Request,
    res: Response,
    next: (e?: unknown) => void,
  ) => {
    if (req.path.startsWith('/api/')) {
      const status = err.type === 'entity.too.large' ? 413 : err.status && err.status >= 400 ? err.status : 400;
      const message =
        err.type === 'entity.too.large'
          ? 'Request payload is too large.'
          : err.message || 'Invalid API request.';
      res.status(status).json({ error: message });
      return;
    }
    next(err);
  },
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LogicLanes server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
