import { describe, expect, it } from "vitest";
import { transcriptMatches } from "./transcriptSearch.js";

describe("transcriptMatches", () => {
  it("preserves offsets across caption lines, case changes and repeated matches", () => {
    const text = "Try New  York, then NEW\nYork or new york.";
    const matches = transcriptMatches(text, " new york ");
    expect(matches.map(({ start, end }) => text.slice(start, end))).toEqual(["New  York", "NEW\nYork", "new york"]);
  });

  it("matches punctuation literally and handles non-English text", () => {
    expect(transcriptMatches("C++ (a.b) C++ (axb)", "c++ (a.b)")).toEqual([{ start: 0, end: 9 }]);
    expect(transcriptMatches("Caf\u00e9!", "CAF\u00c9")).toEqual([{ start: 0, end: 4 }]);
  });

  it("skips empty and absent terms", () => {
    expect(transcriptMatches("example", "  ")).toEqual([]);
    expect(transcriptMatches("example", "no match")).toEqual([]);
  });
});
