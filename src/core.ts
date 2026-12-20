import { marked } from "marked";

export type Block =
  | { type: "text"; text: string }
  | { type: "figure"; icon: string; text: string }
  | { type: "flow"; labels: string[] }
  | { type: "table"; rows: string[][] }
  | { type: "bars"; labels: string[]; values: number[] }
  | { type: "range"; label: string; max: number }
  | { type: "tabs"; labels: string[]; panels: Block[][] };

export type Panel = { title: string; blocks: Block[] };
const short = (s: unknown): s is string => typeof s === "string" && !!s.trim() && s.length <= 500;
const list = (a: unknown): a is unknown[] => Array.isArray(a) && a.length > 0 && a.length <= 16;
const labels = (a: unknown): a is string[] => list(a) && a.every(short);

function valid(a: unknown, nested = false): a is Block[] {
  if (!list(a)) return false;
  return a.every(b => {
    if (!b || typeof b !== "object" || !("type" in b)) return false;
    const x = b as Block;
    switch (x.type) {
      case "text": return short(x.text);
      case "figure": return short(x.icon) && x.icon.length <= 12 && short(x.text);
      case "flow": return labels(x.labels);
      case "table": return list(x.rows) && x.rows.every(r => labels(r) && r.length === x.rows[0].length);
      case "bars": return labels(x.labels) && list(x.values) && x.values.length === x.labels.length &&
        x.values.every(n => Number.isFinite(n) && n >= 0 && n <= 1e12);
      case "range": return short(x.label) && Number.isInteger(x.max) && x.max >= 2 && x.max <= 1000;
      case "tabs": return !nested && labels(x.labels) && list(x.panels) &&
        x.labels.length === x.panels.length && x.panels.every(p => valid(p, true));
      default: return false;
    }
  });
}

export function parsePanel(source: string): Panel | undefined {
  if (source.length > 24000) return;
  try {
    const data = JSON.parse(source);
    if (short(data?.title) && valid(data.blocks)) return data;
  } catch { /* Preserve the original code block. */ }
}

// Only top-level, closed fences in assistant messages are eligible.
export function parts(text: string, streaming = false): (string | Panel | null)[] {
  if (!/^```(?:loomkit|versta-ui)/m.test(text)) return [text];
  const result: (string | Panel)[] = [];
  let md = "";
  const tokens = marked.lexer(text);
  for (const token of tokens) {
    if (token.type === "code" && (token.lang === "loomkit" || token.lang === "versta-ui") &&
        /^```(?:loomkit|versta-ui)[ \t]*\n/.test(token.raw)) {
      if (!/\n```[ \t]*\n*$/.test(token.raw)) {
        // Hide the wire format only while it can still become a panel.
        if (streaming && token === tokens.at(-1) && token.text.length <= 24000) return [...result, md, null];
        md += token.raw;
        continue;
      }
      const panel = parsePanel(token.text);
      if (panel) {
        result.push(md, panel);
        md = "";
        continue;
      }
    }
    md += token.raw;
  }
  return result.length ? [...result, md] : [text];
}

export function scaled(values: number[], factor: number) {
  return values.map(n => Number((n * factor).toPrecision(12)));
}
