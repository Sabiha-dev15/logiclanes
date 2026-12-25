import type { ProgrammingLanguage, SolutionStyle } from '../../shared/types';

export interface LanguageOption {
  id: ProgrammingLanguage;
  label: string;
  extension: string;
  shortTag: string;
}

export const LANGUAGES: LanguageOption[] = [
  { id: 'java', label: 'Java', extension: 'java', shortTag: 'JV' },
  { id: 'python', label: 'Python', extension: 'py', shortTag: 'PY' },
  { id: 'javascript', label: 'JavaScript', extension: 'js', shortTag: 'JS' },
  { id: 'typescript', label: 'TypeScript', extension: 'ts', shortTag: 'TS' },
  { id: 'cpp', label: 'C++', extension: 'cpp', shortTag: 'C++' },
  { id: 'csharp', label: 'C#', extension: 'cs', shortTag: 'C#' },
  { id: 'go', label: 'Go', extension: 'go', shortTag: 'GO' },
  { id: 'rust', label: 'Rust', extension: 'rs', shortTag: 'RS' },
  { id: 'kotlin', label: 'Kotlin', extension: 'kt', shortTag: 'KT' },
  { id: 'swift', label: 'Swift', extension: 'swift', shortTag: 'SW' },
  { id: 'c', label: 'C', extension: 'c', shortTag: 'C' },
  { id: 'sql', label: 'SQL', extension: 'sql', shortTag: 'SQL' },
];

export const LANGUAGE_MAP: Record<ProgrammingLanguage, LanguageOption> = Object.fromEntries(
  LANGUAGES.map((lang) => [lang.id, lang]),
) as Record<ProgrammingLanguage, LanguageOption>;

export const SOLUTION_STYLES: { id: SolutionStyle; label: string; description: string }[] = [
  {
    id: 'balanced',
    label: 'Balanced progression',
    description: 'Brute force through optimal trade-offs',
  },
  {
    id: 'interview',
    label: 'Interview focus',
    description: 'Classic patterns and edge cases',
  },
  {
    id: 'clean',
    label: 'Production clean',
    description: 'Readable, idiomatic standard library code',
  },
  {
    id: 'memory',
    label: 'Low memory',
    description: 'In-place and minimal auxiliary space',
  },
];

export interface StarterExample {
  title: string;
  category: string;
  language: ProgrammingLanguage;
  prompt: string;
}

export const STARTER_EXAMPLES: StarterExample[] = [
  {
    title: 'Two Sum',
    category: 'Arrays · Hashing',
    language: 'java',
    prompt:
      'Given an array of integers nums and an integer target, return the indices of the two numbers that add up to target. Assume each input has exactly one solution and you cannot use the same element twice.',
  },
  {
    title: 'Valid Parentheses',
    category: 'Strings · Stack',
    language: 'java',
    prompt:
      'Given a string containing only the characters (, ), {, }, [ and ], determine if the input string is valid. Brackets must be closed by the same type and in the correct order.',
  },
  {
    title: 'Longest Substring Without Repeats',
    category: 'Sliding Window',
    language: 'python',
    prompt:
      'Given a string s, find the length of the longest substring without repeating characters.',
  },
  {
    title: 'Merge Overlapping Intervals',
    category: 'Sorting · Intervals',
    language: 'cpp',
    prompt:
      'Given a collection of intervals [start, end], merge all overlapping intervals and return an array of the non-overlapping intervals that cover all the intervals in the input.',
  },
  {
    title: 'Detect Cycle in Linked List',
    category: 'Pointers · Linked List',
    language: 'javascript',
    prompt:
      'Given the head of a singly linked list, determine if the linked list has a cycle in it.',
  },
  {
    title: 'Coin Change Minimum',
    category: 'Dynamic Programming',
    language: 'go',
    prompt:
      'Given an integer array coins representing coin denominations and an integer amount, return the fewest number of coins needed to make up that amount, or -1 if it cannot be made up.',
  },
];
