import { useState, type ComponentType, type ComponentProps } from "react";
import { scaled, type Panel } from "./core.js";

export interface Selection {
  title: string;
  choices: string[];
}

export interface PanelOptions {
  onAction?: (selection: Selection) => void;
  actionLabel?: string;
  className?: string;
  Button?: "button" | ComponentType<ComponentProps<"button">>;
}

export function PanelView({ panel, onAction, actionLabel = "Use selection", className, Button = "button" }:
  PanelOptions & { panel: Panel }) {
  const [state, setState] = useState<Record<string, number>>({});
  const choices: string[] = [];
  function render(blocks: Panel["blocks"], path = "", factor = 1): React.ReactNode {
    return blocks.map((b, i) => {
      const key = path + i;
      const choose = (value: number) => setState(prev => ({ ...prev, [key]: value }));
      switch (b.type) {
        case "text": return <p key={key}>{b.text}</p>;
        case "figure": return <div key={key} style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 36 }}>{b.icon}</span>{b.text}
        </div>;
        case "flow": return <div key={key} style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
          {b.labels.map((label, j) => <span key={j} style={{ maxWidth: "100%" }}>
            {j > 0 && " → "}<span style={{ display: "inline-block", maxWidth: "100%", padding: "5px 10px", border: "1px solid currentColor", borderRadius: 8 }}>{label}</span>
          </span>)}
        </div>;
        case "table": return <div key={key} style={{ overflowX: "auto" }}><table><tbody>
          {b.rows.map((row, j) => <tr key={j}>{row.map((cell, k) =>
            j ? <td key={k}>{cell}</td> : <th key={k}>{cell}</th>)}</tr>)}
        </tbody></table></div>;
        case "range": {
          const n = state[key] ?? 1;
          factor = n;
          choices.push(b.label + " × " + n);
          return <label key={key}>{b.label} × {n}
            <input style={{ width: "100%" }} type="range" min={1} max={b.max} value={n}
              onChange={e => choose(e.target.valueAsNumber)} />
          </label>;
        }
        case "tabs": {
          const selected = state[key] ?? 0;
          choices.push(b.labels[selected]);
          return <div key={key}><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {b.labels.map((label, j) => <Button key={j} type="button" aria-pressed={selected === j}
              disabled={selected === j} onClick={() => choose(j)}>{label}</Button>)}
          </div>{render(b.panels[selected], key + "." + selected + ".", factor)}</div>;
        }
        case "bars": {
          const values = scaled(b.values, factor);
          const max = Math.max(...values) || 1;
          return <div key={key}>{values.map((n, j) => <div key={j} style={{ marginBlock: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>{b.labels[j]}<b>{n}</b></div>
            <div style={{ background: "currentColor", opacity: 0.55, height: 7, borderRadius: 4, width: n / max * 100 + "%" }} />
          </div>)}</div>;
        }
      }
    });
  }
  const content = render(panel.blocks);
  return <section className={className} style={{ padding: 14, marginBlock: 12, border: "1px solid color-mix(in srgb,currentColor 18%,transparent)", borderRadius: 12, overflowWrap: "anywhere", display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 10 }}>
    <strong>{panel.title}</strong>{content}
    {choices.length > 0 && <div>
      <div style={{ opacity: 0.75 }}>{choices.join(" · ")}</div>
      {onAction && <Button type="button" onClick={() => onAction({ title: panel.title, choices })}>
        {actionLabel}
      </Button>}
    </div>}
  </section>;
}
