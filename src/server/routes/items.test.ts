import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import fastify from "fastify";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ItemPage } from "../../shared/types.js";

const dir = mkdtempSync(path.join(tmpdir(), "learncache-pages-"));
const app = fastify();

beforeAll(async () => {
  vi.stubEnv("DATA_DIR", dir);
  const { registerItemRoutes } = await import("./items.js");
  const { sqliteRun } = await import("../db/client.js");
  const { createItem, updateItem, upsertTranscript } = await import("../db/repository.js");
  await registerItemRoutes(app);

  for (let i = 0; i < 103; i++) {
    const url = "https://example.com/audio/" + i;
    const { id } = createItem({ url, canonicalUrl: url, sourceType: i < 8 ? "podcast" : "audio" });
    updateItem(id, { title: "Recording " + i, status: i === 0 ? "failed" : "complete" });
    if (i < 8) {
      upsertTranscript({
        itemId: id, source: "audio_transcription", language: "en", segments: [],
        text: "We asked about New\nYork and a caf\u00e9 with <tags>."
      });
    }
    // Deliberately tie the sort keys and put the podcast matches on the oldest pages.
    sqliteRun("UPDATE items SET updated_at = ? WHERE id = ?", [Math.floor(i / 10), id]);
  }
});

afterAll(async () => {
  const { sqlite } = await import("../db/client.js");
  await app.close();
  sqlite.close();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

async function page(params: string) {
  const response = await app.inject({ url: "/api/items?" + params });
  expect(response.statusCode).toBe(200);
  return response.json<ItemPage>();
}

describe("library pages", () => {
  it("keeps the old default size but makes every item reachable exactly once", async () => {
    const first = await page("");
    expect(first).toMatchObject({ page: 1, pageSize: 100, total: 103 });
    const pages = await Promise.all([1, 2, 3, 4, 5].map((n) => page("pageSize=25&page=" + n)));
    expect(pages.map((p) => p.items.length)).toEqual([25, 25, 25, 25, 3]);
    const ids = pages.flatMap((p) => p.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(103);
    expect(ids.slice(0, 100)).toEqual(first.items.map((item) => item.id));
  });

  it("filters before counting and returns a navigable transcript excerpt", async () => {
    const result = await page("query=new+york&source=podcast&status=complete&pageSize=5&page=2");
    expect(result.total).toBe(7);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].transcriptHit).toEqual({
      before: "We asked about ", match: "New\nYork", after: " and a caf\u00e9 with <tags>."
    });
    expect((await page("query=caf%C3%A9")).total).toBe(8);
    expect((await page("query=recording")).items[0].transcriptHit).toBeUndefined();
    expect((await page("query=nonexistent&page=3")).page).toBe(1);
  });

  it("rejects invalid pagination parameters", async () => {
    for (const params of ["page=0", "page=-1", "page=1.5", "pageSize=0", "pageSize=101", "page=abc"]) {
      const response = await app.inject({ url: "/api/items?" + params });
      expect(response.statusCode).toBe(400);
    }
  });

  it("clamps to the new last page after deletion", async () => {
    const params = "source=podcast&status=complete&pageSize=6&page=2";
    const last = await page(params);
    const { deleteItem } = await import("../db/repository.js");
    deleteItem(last.items[0].id);
    expect(await page(params)).toMatchObject({ page: 1, total: 6 });
  });
});
