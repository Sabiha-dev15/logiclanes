import type { ReactNode } from 'react';
import type { ProgrammingLanguage } from '../../shared/types';

const COMMON_KEYWORDS = new Set([
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue',
  'return', 'try', 'catch', 'finally', 'throw', 'throws', 'new', 'this', 'super',
  'true', 'false', 'null', 'nil', 'None', 'True', 'False', 'undefined', 'class',
  'interface', 'struct', 'enum', 'extends', 'implements', 'import', 'export', 'from',
  'package', 'public', 'private', 'protected', 'static', 'final', 'const', 'let', 'var',
  'void', 'async', 'await', 'function', 'def', 'fn', 'func', 'fun', 'val', 'in', 'of',
  'and', 'or', 'not', 'is', 'as', 'pass', 'elif', 'yield', 'lambda', 'with', 'mut',
  'pub', 'use', 'mod', 'match', 'loop', 'impl', 'where', 'type', 'typedef', 'sizeof',
  'using', 'namespace', 'template', 'typename', 'virtual', 'override', 'readonly',
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'GROUP',
  'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'WITH', 'AS', 'AND', 'OR', 'NOT', 'IN',
  'IS', 'NULL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DISTINCT', 'UNION', 'ALL',
  'EXISTS', 'OVER', 'PARTITION', 'DESC', 'ASC', 'INSERT', 'INTO', 'VALUES', 'UPDATE',
  'SET', 'DELETE', 'CREATE', 'TABLE', 'INDEX',
  'select', 'from', 'where', 'join', 'left', 'right', 'inner', 'outer', 'on', 'group',
  'by', 'order', 'having', 'limit', 'offset', 'with', 'distinct', 'union', 'exists',
  'over', 'partition', 'desc', 'asc', 'then', 'end', 'when', 'defer', 'range', 'go',
  'chan', 'guard', 'protocol', 'extension', 'throws', 'rethrows',
]);

const COMMON_TYPES = new Set([
  'int', 'long', 'double', 'float', 'boolean', 'bool', 'char', 'byte', 'short', 'string',
  'String', 'Integer', 'Long', 'Double', 'Float', 'Boolean', 'Character', 'Object',
  'List', 'ArrayList', 'LinkedList', 'Map', 'HashMap', 'LinkedHashMap', 'TreeMap',
  'Set', 'HashSet', 'TreeSet', 'Deque', 'ArrayDeque', 'Queue', 'Stack', 'PriorityQueue',
  'Arrays', 'Collections', 'Math', 'System', 'Optional', 'Stream', 'Vector', 'vector',
  'unordered_map', 'unordered_set', 'map', 'set', 'pair', 'size_t', 'auto', 'void',
  'number', 'any', 'unknown', 'never', 'Record', 'Array', 'Promise', 'BigInt', 'RegExp',
  'Vec', 'HashMap', 'HashSet', 'Option', 'Result', 'Some', 'usize', 'isize', 'i32', 'i64',
  'u32', 'f64', 'str', 'bool', 'dict', 'list', 'tuple', 'range', 'len', 'enumerate',
  'Dictionary', 'HashSet', 'IEnumerable', 'Int', 'Any', 'Unit', 'COUNT', 'SUM', 'AVG',
  'MAX', 'MIN', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'COALESCE', 'LAG', 'LEAD',
]);

function getCommentRegex(lang: ProgrammingLanguage): string {
  if (lang === 'python') return '#[^\\n]*';
  if (lang === 'sql') return '--[^\\n]*|/\\*[\\s\\S]*?\\*/';
  return '//[^\\n]*|/\\*[\\s\\S]*?\\*/';
}

export function highlightCodeLine(line: string, language: ProgrammingLanguage): ReactNode[] {
  const commentPattern = getCommentRegex(language);
  const tokenRegex = new RegExp(
    `(${commentPattern})|` +
      `(\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)|` +
      `(@[A-Za-z_][A-Za-z0-9_]*)|` +
      `(\\b\\d+(?:\\.\\d+)?[fFdDlL]?\\b)|` +
      `([A-Za-z_][A-Za-z0-9_]*)(?=\\s*\\()|` +
      `([A-Za-z_][A-Za-z0-9_]*)`,
    'g',
  );

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }

    const [full, comment, str, annotation, num, fnCall, ident] = match;

    if (comment) {
      nodes.push(
        <span key={key++} className="tok-cmt">
          {full}
        </span>,
      );
    } else if (str) {
      nodes.push(
        <span key={key++} className="tok-str">
          {full}
        </span>,
      );
    } else if (annotation) {
      nodes.push(
        <span key={key++} className="tok-ann">
          {full}
        </span>,
      );
    } else if (num) {
      nodes.push(
        <span key={key++} className="tok-num">
          {full}
        </span>,
      );
    } else if (fnCall) {
      if (COMMON_KEYWORDS.has(fnCall)) {
        nodes.push(
          <span key={key++} className="tok-kw">
            {full}
          </span>,
        );
      } else if (COMMON_TYPES.has(fnCall)) {
        nodes.push(
          <span key={key++} className="tok-type">
            {full}
          </span>,
        );
      } else {
        nodes.push(
          <span key={key++} className="tok-fn">
            {full}
          </span>,
        );
      }
    } else if (ident) {
      if (COMMON_KEYWORDS.has(ident)) {
        nodes.push(
          <span key={key++} className="tok-kw">
            {full}
          </span>,
        );
      } else if (COMMON_TYPES.has(ident)) {
        nodes.push(
          <span key={key++} className="tok-type">
            {full}
          </span>,
        );
      } else {
        nodes.push(full);
      }
    } else {
      nodes.push(full);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [''];
}
