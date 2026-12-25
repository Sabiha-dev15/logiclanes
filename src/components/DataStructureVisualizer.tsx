import { useMemo } from 'react';
import type { ExecutionVariable } from '../../shared/types';

interface DataStructureVisualizerProps {
  variables: ExecutionVariable[];
}

interface ParsedArray {
  name: string;
  items: string[];
  changed: boolean;
}

interface ParsedMap {
  name: string;
  entries: [string, string][];
  changed: boolean;
}

const POINTER_NAMES = new Set([
  'i', 'j', 'k', 'l', 'r', 'left', 'right', 'low', 'high', 'mid',
  'start', 'end', 'idx', 'index', 'p', 'p1', 'p2', 'pos', 'curr', 'prev',
  'slow', 'fast', 'head', 'tail', 'ptr', 'windowstart', 'windowend',
]);

function tryParseArray(raw: string): string[] | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null;
  if (trimmed.includes('{') && trimmed.includes(':')) return null; // avoid complex object arrays
  try {
    const parsed = JSON.parse(trimmed.replace(/'/g, '"'));
    if (Array.isArray(parsed) && parsed.length > 0 && parsed.length <= 16) {
      return parsed.map((item) => (typeof item === 'string' ? item : String(item)));
    }
  } catch {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    const parts = inner.split(',').map((p) => p.trim());
    if (parts.length > 0 && parts.length <= 16 && parts.every((p) => p.length <= 12)) {
      return parts;
    }
  }
  return null;
}

function tryParseMap(raw: string): [string, string][] | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return [];
  try {
    const normalized = trimmed.replace(/([a-zA-Z0-9_-]+)\s*:/g, '"$1":').replace(/'/g, '"');
    const parsed = JSON.parse(normalized);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const entries = Object.entries(parsed).map(([k, v]) => [k, String(v)] as [string, string]);
      return entries.length <= 12 ? entries : entries.slice(0, 12);
    }
  } catch {
    const pairs = inner.split(',').map((pair) => pair.trim());
    const result: [string, string][] = [];
    for (const pair of pairs) {
      const sep = pair.includes(':') ? ':' : pair.includes('=') ? '=' : null;
      if (!sep) return null;
      const [k, ...rest] = pair.split(sep);
      const v = rest.join(sep).trim();
      if (!k.trim() || !v) return null;
      result.push([k.trim().replace(/^['"]|['"]$/g, ''), v.replace(/^['"]|['"]$/g, '')]);
    }
    return result.length <= 12 ? result : result.slice(0, 12);
  }
  return null;
}

export function DataStructureVisualizer({ variables }: DataStructureVisualizerProps) {
  const { arrays, maps, pointers } = useMemo(() => {
    const parsedArrays: ParsedArray[] = [];
    const parsedMaps: ParsedMap[] = [];
    const ptrMap = new Map<number, string[]>();

    for (const v of variables) {
      const arr = tryParseArray(v.value);
      if (arr && arr.length > 0) {
        parsedArrays.push({ name: v.name, items: arr, changed: v.changed });
        continue;
      }

      const mapEntries = tryParseMap(v.value);
      if (mapEntries !== null) {
        parsedMaps.push({ name: v.name, entries: mapEntries, changed: v.changed });
        continue;
      }

      const lower = v.name.toLowerCase();
      if (POINTER_NAMES.has(lower)) {
        const idx = Number(v.value.trim());
        if (Number.isInteger(idx) && idx >= 0 && idx < 16) {
          const existing = ptrMap.get(idx) ?? [];
          existing.push(v.name);
          ptrMap.set(idx, existing);
        }
      }
    }

    return { arrays: parsedArrays, maps: parsedMaps, pointers: ptrMap };
  }, [variables]);

  if (arrays.length === 0 && maps.length === 0) {
    return null;
  }

  return (
    <div className="border border-[#E4E7EC] dark:border-[#232E3E] rounded-lg bg-[#FFFFFF] dark:bg-[#131A24] p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
          Data structure view
        </h3>
        <span className="text-[11px] text-[#64748B] dark:text-[#8292A8]">
          Live state for this step
        </span>
      </div>

      {arrays.map((arr) => (
        <div key={arr.name} className="space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {arr.name}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#8292A8] tabular-nums">
              {arr.items.length} items
            </span>
            {arr.changed && (
              <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                · Updated
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {arr.items.map((item, idx) => {
              const activePtrs = pointers.get(idx) ?? [];
              const hasPtr = activePtrs.length > 0;
              return (
                <div key={`${arr.name}-${idx}`} className="flex flex-col items-center">
                  <span className="font-mono text-[10px] text-[#64748B] dark:text-[#8292A8] tabular-nums mb-0.5">
                    [{idx}]
                  </span>
                  <div
                    className={`min-w-[40px] px-2.5 py-2 rounded-md border font-mono text-xs text-center tabular-nums transition-colors ${
                      hasPtr
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold dark:border-[#3B82F6] dark:bg-[#17253B] dark:text-[#7AB3FF]'
                        : 'border-[#E4E7EC] bg-[#F8F9FB] text-[#111827] dark:border-[#232E3E] dark:bg-[#0C1118] dark:text-[#E2E8F0]'
                    }`}
                  >
                    {item}
                  </div>
                  {hasPtr && (
                    <span className="mt-1 font-mono text-[10px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      {activePtrs.join(', ')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {maps.map((m) => (
        <div key={m.name} className="space-y-2 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {m.name}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#8292A8] tabular-nums">
              {m.entries.length} {m.entries.length === 1 ? 'entry' : 'entries'}
            </span>
            {m.changed && (
              <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                · Updated
              </span>
            )}
          </div>

          {m.entries.length === 0 ? (
            <p className="font-mono text-xs text-[#64748B] dark:text-[#8292A8]">
              {'{ } (empty)'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {m.entries.map(([k, v]) => (
                <div
                  key={`${m.name}-${k}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-[#E4E7EC] dark:border-[#232E3E] bg-[#F8F9FB] dark:bg-[#0C1118] font-mono text-xs"
                >
                  <span className="text-[#475569] dark:text-[#94A3B8] truncate">{k}</span>
                  <span aria-hidden="true" className="text-[#94A3B8]">
                    →
                  </span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums truncate">
                    {v}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
