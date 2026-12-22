// Match plain text, including phrases that straddle two caption lines.
export function transcriptMatches(text: string, query: string) {
  const phrase = query.trim();
  if (!phrase) return [];
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return Array.from(text.matchAll(new RegExp(escaped, "giu")), (match) => ({
    start: match.index,
    end: match.index + match[0].length
  }));
}
