import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LoomKit, PanelView } from "../src/index.js";

test("model strings remain text and inactive panels are not mounted", () => {
  const out = renderToStaticMarkup(<PanelView panel={{ title: "<script>", blocks: [
    { type: "tabs", labels: ["First", "Second"], panels: [
      [{ type: "bars", labels: ["<img src=x>"], values: [30] }],
      [{ type: "text", text: "Hidden" }],
    ] },
  ] }} />);
  expect(out).toContain("&lt;script&gt;");
  expect(out).toContain("&lt;img src=x&gt;");
  expect(out).not.toContain("Hidden");
});

test("renders mixed content with an optional host action and safe pending state", () => {
  const prefix = "Intro\n\n```loomkit\n" + JSON.stringify({ title: "Trip", blocks: [{ type: "range", label: "People", max: 4 }] });
  expect(renderToStaticMarkup(<LoomKit content={prefix} streaming />)).toContain("Loading");
  const content = prefix + "\n```\n\nEnd";
  const out = renderToStaticMarkup(<LoomKit content={content} onAction={() => {}} />);
  expect(out).toMatch(/Intro.*Trip.*People.*Use selection.*End/s);
  expect(renderToStaticMarkup(<LoomKit content={content} />)).not.toContain("Use selection");
});
