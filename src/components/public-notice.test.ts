import { describe, expect, it } from "vitest";
import { formatPublicNotice } from "./public-notice";

describe("public event summaries", () => {
  it("keeps the actor, target, and action clear for nominations and executions", () => {
    expect(formatPublicNotice("Alex nominated Blair (dead).")).toEqual({
      action: "Nominated",
      detail: "Alex → Blair (dead)",
    });
    expect(formatPublicNotice("Alex was executed immediately after nominating Blair, the Virgin.")).toEqual({
      action: "Executed",
      detail: "Alex · nominated Blair (Virgin)",
    });
  });

  it("preserves vote results and falls back to unknown future notices", () => {
    expect(formatPublicNotice("Blair received 2 votes; 3 are needed to get on the block.")).toEqual({
      action: "Below threshold",
      detail: "Blair · 2 of 3 votes",
    });
    expect(formatPublicNotice("A future public event.")).toEqual({ action: null, detail: "A future public event." });
  });
});
