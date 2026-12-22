import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Youtube
} from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ItemDetail, ItemPage, ItemStatus, SourceType, TranscriptHit } from "../shared/types.js";
import { createItem, deleteItem, getItem, listItems, reprocessItem, type ItemFilters } from "./api.js";
import { Transcript } from "./Transcript.js";

const statusOptions: Array<ItemStatus | "all"> = ["all", "queued", "processing", "complete", "failed"];
const sourceOptions: Array<SourceType | "all"> = ["all", "youtube", "podcast", "audio", "unknown"];

export default function App({ authEnabled = false, userMenu }: { authEnabled?: boolean; userMenu?: React.ReactNode }) {
  const [filters, setFilters] = useState<ItemFilters>({ query: "", status: "all", source: "all", page: 1 });
  const [library, setLibrary] = useState<ItemPage>({ items: [], page: 1, pageSize: 25, total: 0 });
  const { items, total, page, pageSize } = library;
  const [revision, refreshItems] = useReducer((value: number) => value + 1, 0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [jump, setJump] = useState<TranscriptHit | null>(null);
  const [detail, setDetail] = useState<ItemDetail | null>(null);
  const [captureUrl, setCaptureUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reader = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isFiltered = filters.query.trim() !== "" || filters.status !== "all" || filters.source !== "all";

  useEffect(() => {
    const sharedUrl = extractSharedUrl(new URL(window.location.href));
    if (sharedUrl) setCaptureUrl(sharedUrl);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listItems(filters, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setLibrary(result);
        setSelectedId((current) => current ?? result.items[0]?.id ?? null);
        // Deleting the last item on the final page can move us back one page.
        if (result.page !== filters.page) setFilters({ ...filters, page: result.page });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, revision]);

  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [filters]);

  const hasActiveJobs = useMemo(
    () => items.some((item) => item.status === "queued" || item.status === "processing") || detail?.status === "queued" || detail?.status === "processing",
    [detail?.status, items]
  );

  useEffect(() => {
    if (!selectedId) return;
    // Discard slow responses for a previous selection, including background polls.
    let cancelled = false;
    const refreshDetail = () => {
      void getItem(selectedId)
        .then((item) => {
          if (!cancelled) setDetail(item);
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(errorMessage(err));
        });
    };
    refreshDetail();
    const timer = hasActiveJobs ? window.setInterval(refreshDetail, 3000) : undefined;
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [selectedId, hasActiveJobs]);

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(refreshItems, 3000);
    return () => window.clearInterval(timer);
  }, [hasActiveJobs]);

  function changeFilters(change: Partial<ItemFilters>) {
    setFilters((current) => ({ ...current, page: 1, ...change }));
    setError(null);
  }

  function openItem(id: string, hit?: TranscriptHit) {
    setSelectedId(id);
    setJump(hit ? { ...hit } : null);
    if (window.matchMedia("(max-width: 920px)").matches) reader.current?.scrollIntoView();
    else if (!hit) reader.current?.scrollTo(0, 0);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!captureUrl.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await createItem(captureUrl);
      setCaptureUrl("");
      openItem(result.item.id);
      changeFilters({ page: 1 });
      if (result.duplicate) setError("Already in the inbox.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function onReprocess() {
    if (!detail) return;
    setError(null);
    const next = await reprocessItem(detail.id);
    setDetail((current) => current?.id === next.id ? next : current);
    refreshItems();
  }

  async function onDelete() {
    if (!detail) return;
    const deletedId = detail.id;
    await deleteItem(deletedId);
    setDetail((current) => current?.id === deletedId ? null : current);
    setSelectedId((current) => current === deletedId ? null : current);
    setJump(null);
    refreshItems();
  }

  return (
    <main className="app-shell">
      <section className="sidebar" aria-label="Library">
        {userMenu}
        <form className="capture" onSubmit={onSubmit}>
          <Youtube aria-hidden="true" />
          <input
            value={captureUrl}
            onChange={(event) => setCaptureUrl(event.target.value)}
            placeholder="YouTube or podcast URL"
            aria-label="Capture URL"
          />
          <button className="icon-button primary" type="submit" disabled={submitting || !captureUrl.trim()} title="Capture">
            {submitting ? <Loader2 className="spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
          </button>
        </form>

        <div className="filters">
          <label className="search-box">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={filters.query}
              onChange={(event) => changeFilters({ query: event.target.value })}
              placeholder="Search library and transcripts"
              aria-label="Search library"
            />
          </label>

          <select aria-label="Filter by status" value={filters.status} onChange={(event) => changeFilters({ status: event.target.value as ItemFilters["status"] })}>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status === "all" ? "All statuses" : titleCase(status)}
              </option>
            ))}
          </select>

          <select aria-label="Filter by source" value={filters.source} onChange={(event) => changeFilters({ source: event.target.value as ItemFilters["source"] })}>
            {sourceOptions.map((source) => (
              <option key={source} value={source}>
                {source === "all" ? "All sources" : titleCase(source)}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="notice">
            <AlertCircle aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div ref={list} className="item-list" role="region" aria-label="Saved items" aria-busy={loading} tabIndex={0}>
          {items.map((item) => (
            <div key={item.id} className={`item-entry ${item.id === selectedId ? "selected" : ""}`}>
              <button
                className="item-row"
                aria-current={item.id === selectedId ? "true" : undefined}
                onClick={() => openItem(item.id)}
              >
                <StatusIcon status={item.status} />
                <span className="item-main">
                  <span className="item-title">{item.title || item.canonicalUrl}</span>
                  <span className="item-meta">
                    {titleCase(item.sourceType)}
                    {item.creator ? ` · ${item.creator}` : ""}
                  </span>
                </span>
              </button>
              {item.transcriptHit && (
                <button className="transcript-hit" title="Open in transcript" onClick={() => openItem(item.id, item.transcriptHit)}>
                  <span className="sr-only">Open in transcript: </span>
                  {item.transcriptHit.before}<mark>{item.transcriptHit.match}</mark>{item.transcriptHit.after}
                </button>
              )}
            </div>
          ))}
          {!loading && items.length === 0 && (
            <div className="empty" role="status">{isFiltered ? "No matching items." : "No saved items yet."}</div>
          )}
        </div>
        {total > 0 && (
          <nav className="pagination" aria-label="Library pages">
            <span role="status">{(page - 1) * pageSize + 1}&ndash;{Math.min(page * pageSize, total)} of {total}</span>
            {total > pageSize && (
              <>
                <button className="icon-button" title="First page" disabled={loading || page === 1} onClick={() => changeFilters({ page: 1 })}><ChevronsLeft /></button>
                <button className="icon-button" title="Previous page" disabled={loading || page === 1} onClick={() => changeFilters({ page: page - 1 })}><ChevronLeft /></button>
                <button className="icon-button" title="Next page" disabled={loading || page * pageSize >= total} onClick={() => changeFilters({ page: page + 1 })}><ChevronRight /></button>
                <button className="icon-button" title="Last page" disabled={loading || page * pageSize >= total} onClick={() => changeFilters({ page: Math.ceil(total / pageSize) })}><ChevronsRight /></button>
              </>
            )}
          </nav>
        )}
      </section>

      <section key={selectedId} ref={reader} className="detail-pane" aria-label="Selected item" tabIndex={0}>
        {detail && detail.id === selectedId ? (
          <DetailView
            detail={detail}
            jump={jump}
            authEnabled={authEnabled}
            onReprocess={() => void onReprocess().catch((err: unknown) => setError(errorMessage(err)))}
            onDelete={() => void onDelete().catch((err: unknown) => setError(errorMessage(err)))}
          />
        ) : (
          <div className="blank-state">
            <FileText aria-hidden="true" />
            <span>{selectedId && !error ? "Loading item..." : "Select an item."}</span>
          </div>
        )}
      </section>
    </main>
  );
}

function DetailView({
  detail,
  jump,
  authEnabled,
  onReprocess,
  onDelete
}: {
  detail: ItemDetail;
  jump: TranscriptHit | null;
  authEnabled: boolean;
  onReprocess: () => void;
  onDelete: () => void;
}) {
  const thumbnailSrc = detail.thumbnailPath ? `/api/items/${detail.id}/thumbnail` : detail.thumbnailUrl;
  const transcript = detail.transcript?.text ?? "";
  const hasTranscript = transcript.trim().length > 0;
  const transcriptRef = useRef<HTMLPreElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "blocked">("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(() => setCopyState("idle"), copyState === "copied" ? 2000 : 5000);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopyState("copied");
    } catch {
      const target = transcriptRef.current;
      if (!target) return;
      target.focus();
      window.getSelection()?.selectAllChildren(target);
      setCopyState("blocked");
    }
  }

  const copyButton = hasTranscript ? (
    <button className="copy-transcript" type="button" onClick={copyTranscript} aria-label="Copy transcript">
      {copyState === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copyState === "copied" ? "Copied" : "Copy transcript"}
    </button>
  ) : null;

  return (
    <article className="detail">
      <header className="detail-header">
        <div>
          <div className="source-line">
            <StatusIcon status={detail.status} />
            <span>{titleCase(detail.status)}</span>
            <span>{titleCase(detail.sourceType)}</span>
          </div>
          <h1>{detail.title || detail.canonicalUrl}</h1>
          <div className="byline">
            <p>{detail.creator || detail.canonicalUrl}</p>
            {hasTranscript && (
              <div className="transcript-actions">
                {copyButton}
                <button className="icon-button" type="button" title="Find in transcript" onClick={() => {
                  searchRef.current?.scrollIntoView({ block: "start" });
                  searchRef.current?.focus({ preventScroll: true });
                }}>
                  <Search aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="actions">
          <a className="icon-button" href={`/api/items/${detail.id}/export.md`} title="Export Markdown">
            <Download aria-hidden="true" />
          </a>
          <a className="icon-button" href={`/api/items/${detail.id}/export.json`} title="Export JSON">
            <FileJson aria-hidden="true" />
          </a>
          <a className="icon-button" href={`/api/items/${detail.id}/export.zip`} title="Export ZIP">
            <Archive aria-hidden="true" />
          </a>
          <button className="icon-button" onClick={onReprocess} title="Reprocess">
            <RefreshCw aria-hidden="true" />
          </button>
          <button className="icon-button danger" onClick={onDelete} title="Delete">
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      </header>

      <section className="source-card">
        {thumbnailSrc ? (
          <img src={thumbnailSrc} alt="" loading="lazy" />
        ) : (
          <div className="source-thumb-placeholder">
            <FileText aria-hidden="true" />
          </div>
        )}
        <div className="source-card-main">
          <div className="section-heading">Source</div>
          <h2>{detail.title || detail.canonicalUrl}</h2>
          <div className="source-facts">
            <span>{titleCase(detail.sourceType)}</span>
            {detail.creator && <span>{detail.creator}</span>}
            {detail.durationSeconds !== null && <span>{formatTimestamp(detail.durationSeconds)}</span>}
            <span>{titleCase(detail.status)}</span>
            {detail.summary?.model && <span>{detail.summary.model}</span>}
            {authEnabled && <span>Protected</span>}
          </div>
          <div className="source-links">
            <a href={detail.canonicalUrl} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" />
              Open source
            </a>
            {detail.url !== detail.canonicalUrl && (
              <a href={detail.url} target="_blank" rel="noreferrer">
                Original link
              </a>
            )}
          </div>
        </div>
      </section>

      {detail.error && (
        <div className="notice error">
          <AlertCircle aria-hidden="true" />
          <span>{detail.error}</span>
        </div>
      )}

      {detail.summary ? (
        <section className="notes">
          <div className="section-heading">TL;DR</div>
          <p className="tldr">{detail.summary.notes.tldr}</p>

          <div className="section-heading">Key Ideas</div>
          <ul>
            {detail.summary.notes.keyIdeas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>

          {detail.summary.notes.timestampedOutline.length > 0 && (
            <>
              <div className="section-heading">Outline</div>
              <div className="timeline">
                {detail.summary.notes.timestampedOutline.map((item, index) => (
                  <div className="timeline-row" key={`${item.label}-${index}`}>
                    <span>{formatTimestamp(item.timestamp)}</span>
                    <strong>{item.label}</strong>
                    <p>{item.summary}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {detail.summary.notes.notableClaims.length > 0 && (
            <>
              <div className="section-heading">Claims</div>
              <ul>
                {detail.summary.notes.notableClaims.map((claim, index) => (
                  <li key={`${claim.claim}-${index}`}>
                    {formatTimestamp(claim.timestamp) ? `${formatTimestamp(claim.timestamp)} · ` : ""}
                    {claim.claim} <span className="muted">({claim.support})</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {detail.summary.notes.followUpQuestions.length > 0 && (
            <>
              <div className="section-heading">Questions</div>
              <ul>
                {detail.summary.notes.followUpQuestions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </>
          )}

          {detail.summary.notes.tags.length > 0 && (
            <div className="tag-row">
              {detail.summary.notes.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="pending-panel">
          <Loader2 className={detail.status === "processing" || detail.status === "queued" ? "spin" : ""} aria-hidden="true" />
          <span>{detail.status === "failed" ? "Processing failed." : "Waiting for notes."}</span>
        </section>
      )}

      <section className="split-section">
        <div>
          <div className="transcript-heading">
            <h2 className="section-heading" id="transcript-title">Transcript</h2>
            {copyButton}
          </div>
          <div role="status" className={copyState === "blocked" ? "copy-warning" : "sr-only"}>
            {copyState === "copied" && "Transcript copied."}
            {copyState === "blocked" && "Clipboard blocked. Copy the selected text manually."}
          </div>
          <Transcript text={transcript} jump={jump} searchRef={searchRef} transcriptRef={transcriptRef} />
        </div>
        <div>
          <div className="section-heading">Log</div>
          <div className="log-list">
            {detail.logs.map((log) => (
              <div className={`log-row ${log.level}`} key={log.id}>
                <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                <p>{log.message}</p>
              </div>
            ))}
            {detail.logs.length === 0 && <p className="muted">No log entries.</p>}
          </div>
        </div>
      </section>
    </article>
  );
}

function StatusIcon({ status }: { status: ItemStatus }) {
  if (status === "complete") return <CheckCircle2 className="status complete" aria-hidden="true" />;
  if (status === "failed") return <AlertCircle className="status failed" aria-hidden="true" />;
  if (status === "processing") return <Loader2 className="status processing spin" aria-hidden="true" />;
  return <Clock3 className="status queued" aria-hidden="true" />;
}

function titleCase(value: string): string {
  return value.replace(/(^|[-_\s])([a-z])/g, (_, space: string, letter: string) => `${space ? " " : ""}${letter.toUpperCase()}`);
}

function formatTimestamp(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "";
  const rounded = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  return hours > 0 ? `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}` : `${minutes}:${secs.toString().padStart(2, "0")}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function extractSharedUrl(url: URL): string | null {
  const direct = url.searchParams.get("url") ?? url.searchParams.get("link");
  if (direct) return direct;

  const sharedText = [url.searchParams.get("text"), url.searchParams.get("title")]
    .filter(Boolean)
    .join(" ");
  const match = sharedText.match(/https?:\/\/\S+/);
  return match?.[0] ?? null;
}
