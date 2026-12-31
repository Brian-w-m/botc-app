import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TextField } from "./FormField";

describe("TextField", () => {
  it("associates the label, existing hint and validation error with the native input", () => {
    const html = renderToStaticMarkup(
      createElement(TextField, {
        id: "roomCode",
        label: "Room code",
        error: "Check the code.",
        "aria-describedby": "codeHint",
        required: true,
        maxLength: 6,
      }),
    );
    expect(html).toContain('for="roomCode"');
    expect(html).toContain('id="roomCode"');
    expect(html).toContain('aria-describedby="codeHint roomCodeError"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('id="roomCodeError" role="alert"');
    expect(html).toContain('maxLength="6"');
  });

  it("clears the error association when a field is valid", () => {
    const html = renderToStaticMarkup(createElement(TextField, { id: "name", label: "Name", error: "" }));
    expect(html).toContain('aria-invalid="false"');
    expect(html).not.toContain("aria-describedby");
    expect(html).not.toContain('role="alert"');
  });
});
