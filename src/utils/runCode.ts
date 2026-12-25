import type { ProgrammingLanguage, RunCodeResult } from '../../shared/types';
import { fetchApiJson } from './api';

export type ExecutionCapability = 'browser-worker' | 'server-sandbox' | 'trace-only';

export function getExecutionCapability(language: ProgrammingLanguage): ExecutionCapability {
  if (language === 'javascript') return 'browser-worker';
  if (
    language === 'python' ||
    language === 'typescript' ||
    language === 'c' ||
    language === 'cpp'
  ) {
    return 'server-sandbox';
  }
  return 'trace-only';
}

export function getRuntimeLabel(language: ProgrammingLanguage): string {
  switch (language) {
    case 'javascript':
      return 'Browser Web Worker';
    case 'python':
      return 'Python 3.11';
    case 'typescript':
      return 'Node.js 22 (TypeScript)';
    case 'c':
      return 'gcc (C11)';
    case 'cpp':
      return 'g++ (C++17)';
    default:
      return 'Dry-run trace';
  }
}

const JS_WORKER_SOURCE = `
self.onmessage = function(event) {
  const { code, stdin } = event.data || {};
  const logs = [];
  const errors = [];
  const MAX_LEN = 64000;
  let totalLen = 0;
  let truncated = false;

  const formatVal = (val) => {
    if (typeof val === 'string') return val;
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (typeof val === 'function') return val.toString();
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  };

  const pushMsg = (arr, args) => {
    if (totalLen >= MAX_LEN) {
      truncated = true;
      return;
    }
    const line = args.map(formatVal).join(' ');
    if (totalLen + line.length > MAX_LEN) {
      arr.push(line.slice(0, MAX_LEN - totalLen));
      totalLen = MAX_LEN;
      truncated = true;
    } else {
      arr.push(line);
      totalLen += line.length + 1;
    }
  };

  const sandboxConsole = {
    log: (...args) => pushMsg(logs, args),
    info: (...args) => pushMsg(logs, args),
    warn: (...args) => pushMsg(errors, args),
    error: (...args) => pushMsg(errors, args),
  };

  const stdinLines = typeof stdin === 'string' ? stdin.split(/\\r?\\n/) : [];
  let lineIdx = 0;
  const readline = () => (lineIdx < stdinLines.length ? stdinLines[lineIdx++] : '');

  const blocked = () => {
    throw new Error('Network and worker APIs are disabled inside the sandbox.');
  };

  const start = performance.now();
  try {
    const fn = new Function(
      'console',
      'readline',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'importScripts',
      '"use strict";\\n' + code,
    );
    const result = fn(sandboxConsole, readline, blocked, blocked, blocked, blocked);
    if (result !== undefined && logs.length === 0) {
      pushMsg(logs, [result]);
    }
    self.postMessage({
      stdout: logs.join('\\n'),
      stderr: errors.join('\\n'),
      exitCode: 0,
      timedOut: false,
      durationMs: Math.round(performance.now() - start),
      truncated,
    });
  } catch (err) {
    pushMsg(errors, [err && err.message ? err.message : String(err)]);
    self.postMessage({
      stdout: logs.join('\\n'),
      stderr: errors.join('\\n'),
      exitCode: 1,
      timedOut: false,
      durationMs: Math.round(performance.now() - start),
      truncated,
    });
  }
};
`;

function runJavaScriptInWorker(code: string, stdin: string): Promise<RunCodeResult> {
  return new Promise((resolve) => {
    const blob = new Blob([JS_WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    const started = performance.now();
    let settled = false;

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        mode: 'sandbox-worker',
        runtime: 'Browser Web Worker',
        stdout: '',
        stderr: 'Execution timed out after 2.5s (possible infinite loop).',
        exitCode: 124,
        timedOut: true,
        durationMs: Math.round(performance.now() - started),
      });
    }, 2500);

    worker.onmessage = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        mode: 'sandbox-worker',
        runtime: 'Browser Web Worker',
        stdout: event.data.stdout ?? '',
        stderr: event.data.stderr ?? '',
        exitCode: event.data.exitCode ?? 0,
        timedOut: Boolean(event.data.timedOut),
        durationMs: event.data.durationMs ?? Math.round(performance.now() - started),
        truncated: Boolean(event.data.truncated),
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        mode: 'sandbox-worker',
        runtime: 'Browser Web Worker',
        stdout: '',
        stderr: err.message || 'Runtime error inside sandbox.',
        exitCode: 1,
        timedOut: false,
        durationMs: Math.round(performance.now() - started),
      });
    };

    worker.postMessage({ code, stdin });
  });
}

export async function executeCode(
  language: ProgrammingLanguage,
  code: string,
  stdin = '',
): Promise<RunCodeResult> {
  if (language === 'javascript') {
    return runJavaScriptInWorker(code, stdin);
  }

  return fetchApiJson<RunCodeResult>('/api/run-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code, stdin }),
  });
}
