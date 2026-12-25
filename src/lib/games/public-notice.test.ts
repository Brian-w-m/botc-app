import { describe, expect, it } from "vitest";
import { formatPublicNotice, getHeadlines, splitPublicNotices } from "./public-notice";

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

describe("splitPublicNotices", () => {
  const night = [
    "Avery chose Blair as the Moonchild.",
    "Avery and Blair died during the night.",
    "Casey returned to life overnight.",
  ];
  const day = ["The town gathers. Discussion begins.", "Casey nominated Devon."];

  it("separates the night from the day that follows", () => {
    expect(splitPublicNotices([...night, ...day])).toEqual({ night, day });
    expect(splitPublicNotices([])).toEqual({ night: [], day: [] });
  });

  it("leads with the night's deaths and revivals during the day", () => {
    expect(getHeadlines([...night, ...day], "day")).toEqual(night.slice(1));
    expect(getHeadlines(["No one died during the night.", ...day], "day")).toEqual(["No one died during the night."]);
  });

  it("leads with the execution result at night", () => {
    const result = "Devon is executed with 4 votes.";
    expect(getHeadlines([...night, ...day, result], "night")).toEqual([result]);
    expect(getHeadlines([...day, "No execution occurs today."], "night")).toEqual(["No execution occurs today."]);
  });
});
