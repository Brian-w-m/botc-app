import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import ActionChoices from "./ActionChoices";

describe("ActionChoices", () => {
  it("offers nomination targets in a single player picker", () => {
    const html = renderToStaticMarkup(
      createElement(ActionChoices, {
        actions: [
          { id: "a", label: "Nominate Alex", command: { type: "NOMINATE", nomineeId: "a" } },
          { id: "b", label: "Nominate Bea", command: { type: "NOMINATE", nomineeId: "b" } },
        ],
        players: [
          { id: "a", displayName: "Alex", alive: true, hasGhostVote: true },
          { id: "b", displayName: "Bea", alive: true, hasGhostVote: true },
        ],
        onAction: () => undefined,
        busy: false,
        label: "Nominate a player",
      }),
    );
    expect(html).toContain("<select");
    expect(html).toContain("<option value=\"a\">Alex</option>");
    expect(html).toContain("<option value=\"b\">Bea</option>");
    expect(html).not.toContain("Nominate Alex</button>");
  });
});
