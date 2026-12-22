import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { transcriptMatches } from "../shared/transcriptSearch.js";
import type { TranscriptHit } from "../shared/types.js";

interface TranscriptProps {
  text: string;
  jump: TranscriptHit | null;
  searchRef: RefObject<HTMLInputElement | null>;
  transcriptRef: RefObject<HTMLPreElement | null>;
}

export function Transcript({ text, jump, searchRef, transcriptRef }: TranscriptProps) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const matches = useMemo(() => transcriptMatches(text, query), [text, query]);
  const current = Math.min(index, matches.length - 1);
  const active = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!jump || !text) return;
    const { before, match, after } = jump;
    // The same phrase may occur many times. Use the excerpt to locate the right occurrence.
    const start = text.indexOf(before + match + after);
    const at = transcriptMatches(text, match).findIndex((hit) => hit.start === start + before.length);
    setQuery(match);
    setIndex(Math.max(0, at));
    searchRef.current?.scrollIntoView({ block: "start" });
    searchRef.current?.focus({ preventScroll: true });
  }, [jump, text, searchRef]);

  useEffect(() => {
    const box = transcriptRef.current;
    const mark = active.current;
    if (!box || !mark) return;
    // Move only the text inside the transcript, keeping the search controls in view.
    box.scrollTop += mark.getBoundingClientRect().top - box.getBoundingClientRect().top
      - (box.clientHeight - mark.offsetHeight) / 2;
  }, [current, matches, transcriptRef, jump]);

  function move(step: number) {
    if (matches.length) setIndex((current + matches.length + step) % matches.length);
  }

  if (!text.trim()) return <pre className="transcript">No transcript saved yet.</pre>;

  return (
    <>
      <div className="transcript-search" role="search" aria-label="Transcript">
        <label className="search-box">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            placeholder="Find in transcript"
            aria-label="Find in transcript"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                move(event.shiftKey ? -1 : 1);
              }
            }}
          />
        </label>
        <span role="status">{query.trim() ? matches.length ? `${current + 1} of ${matches.length}` : "No matches" : ""}</span>
        <button className="icon-button" title="Previous match" disabled={matches.length < 2} onClick={() => move(-1)}><ChevronUp /></button>
        <button className="icon-button" title="Next match" disabled={matches.length < 2} onClick={() => move(1)}><ChevronDown /></button>
      </div>
      <pre ref={transcriptRef} className="transcript" tabIndex={0} aria-labelledby="transcript-title">
        {matches.map(({ start, end }, i) => (
          <Fragment key={start}>
            {text.slice(i ? matches[i - 1].end : 0, start)}
            <mark ref={current === i ? active : null} aria-current={current === i || undefined}>{text.slice(start, end)}</mark>
          </Fragment>
        ))}
        {text.slice(matches.at(-1)?.end ?? 0)}
      </pre>
    </>
  );
}
