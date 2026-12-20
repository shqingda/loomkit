import { expect, test } from "vitest";
import { parts, parsePanel, scaled } from "../src/core.js";

const bars = { type: "bars", labels: ["A", "B"], values: [0.1, 12] };
const panel = { title: "Cost", blocks: [
  { type: "range", label: "Guests", max: 5 },
  { type: "tabs", labels: ["A", "B"], panels: [[bars], [{ type: "text", text: "Unavailable" }]] },
] };
const fence = "```versta-ui\n" + JSON.stringify(panel) + "\n```";

test("only completed panels activate, preserving adjacent Markdown", () => {
  expect(parts(fence.slice(0, -1))).toEqual([fence.slice(0, -1)]);
  expect(parts("Intro\n\n" + fence + "\n\nMore")).toEqual(["Intro\n\n", panel, "\n\nMore"]);
  expect(parts(fence + "\n\n" + fence)).toEqual(["", panel, "\n\n", panel, ""]);
  expect(scaled(bars.values, 3)).toEqual([0.3, 36]);
});

test("invalid and nested code stays copyable", () => {
  for (const source of ["````md\n" + fence + "\n````", fence.replace("range", "script"), fence.replace("5", "-5")]) {
    expect(parts(source)).toEqual([source]);
  }
  for (const block of [{ ...bars, values: [1] }, { type: "table", rows: [["A"], ["B", "C"]] },
    { type: "tabs", labels: ["x"], panels: [panel.blocks] }, { type: "text", text: "x".repeat(501) }]) {
    expect(parsePanel(JSON.stringify({ title: "X", blocks: [block] }))).toBeUndefined();
  }
});

test("streaming hides only the pending protocol and restores interrupted content", () => {
  const open = fence.slice(0, -3);
  expect(parts(open, true)).toEqual(["", null]);
  expect(parts(open, false)).toEqual([open]);
  expect(parts(fence + "\n\n" + open, true)).toEqual(["", panel, "\n\n", null]);
  expect(parts(fence, true)).toEqual(["", panel, ""]);
});
