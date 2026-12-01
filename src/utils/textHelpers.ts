import type { ExpressionItem, StoryboardBeat } from '../types';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function totalStoryboardWords(beats: StoryboardBeat[]): number {
  return beats.reduce((sum, beat) => sum + countWords(beat.englishLines), 0);
}

/**
 * Splits spoken English lines into at most 2 subtitle lines while preserving
 * every word verbatim in exact order.
 */
export function splitIntoTwoSubtitleLines(text: string): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  if (clean.length <= 42) {
    return [clean];
  }

  const words = clean.split(' ');
  if (words.length <= 2) {
    return [clean];
  }

  const targetCharIndex = Math.floor(clean.length / 2);
  let bestSplitIdx = 1;
  let bestDiff = Infinity;
  let runningLen = 0;

  for (let i = 0; i < words.length - 1; i++) {
    runningLen += words[i].length + (i > 0 ? 1 : 0);
    const diff = Math.abs(runningLen - targetCharIndex);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplitIdx = i + 1;
    }
  }

  const line1 = words.slice(0, bestSplitIdx).join(' ');
  const line2 = words.slice(bestSplitIdx).join(' ');
  return [line1, line2];
}

export function findVerbatimExpressionsInText(
  text: string,
  expressions: ExpressionItem[]
): string[] {
  const found: string[] = [];
  for (const item of expressions) {
    const expr = item.expression.trim();
    if (!expr) continue;
    if (text.includes(expr)) {
      found.push(expr);
    }
  }
  return found;
}

export function getMissingVerbatimExpressions(
  beats: StoryboardBeat[],
  expressions: ExpressionItem[]
): ExpressionItem[] {
  const combined = beats.map((b) => b.englishLines).join('\n');
  return expressions.filter((item) => {
    const expr = item.expression.trim();
    return expr.length > 0 && !combined.includes(expr);
  });
}

export interface TextSegment {
  text: string;
  isHighlight: boolean;
}

export function highlightExpressionSegments(
  text: string,
  rawExpressions: string[]
): TextSegment[] {
  const exprs = Array.from(
    new Set(rawExpressions.map((e) => e.trim()).filter(Boolean))
  ).sort((a, b) => b.length - a.length);

  if (!text || exprs.length === 0) {
    return [{ text, isHighlight: false }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    let earliestIdx = -1;
    let matchedExpr = '';

    for (const expr of exprs) {
      const idx = text.indexOf(expr, cursor);
      if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
        earliestIdx = idx;
        matchedExpr = expr;
      }
    }

    if (earliestIdx === -1) {
      segments.push({ text: text.slice(cursor), isHighlight: false });
      break;
    }

    if (earliestIdx > cursor) {
      segments.push({
        text: text.slice(cursor, earliestIdx),
        isHighlight: false,
      });
    }

    segments.push({
      text: text.slice(earliestIdx, earliestIdx + matchedExpr.length),
      isHighlight: true,
    });
    cursor = earliestIdx + matchedExpr.length;
  }

  return segments;
}
