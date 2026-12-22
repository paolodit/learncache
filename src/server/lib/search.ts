import { transcriptMatches } from "../../shared/transcriptSearch.js";
import type { TranscriptHit } from "../../shared/types.js";

export function buildFtsQuery(input: string): string {
  const tokens = input
    .trim()
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)
    .slice(0, 8);

  return tokens.map((token) => `"${token.replaceAll('"', '""')}"*`).join(" AND ");
}

export function transcriptHit(passage: string | undefined, query: string): TranscriptHit | undefined {
  if (!passage) return;
  const marker = passage.indexOf("\x01");
  const close = passage.indexOf("\x02", marker + 1);
  if (marker < 0 || close <= marker + 1) return;

  // Library queries can match prefixes or separate words. Prefer a contiguous
  // phrase when possible, otherwise offer the first matching word in context.
  const text = passage.replace(/[\x01\x02]/g, "");
  const { start, end } = transcriptMatches(text, query)[0] ?? { start: marker, end: close - 1 };
  return {
    before: text.slice(Math.max(0, start - 40), start),
    match: text.slice(start, end),
    after: text.slice(end, end + 65)
  };
}
