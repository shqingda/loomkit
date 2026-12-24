import { useId, useState, type ComponentType, type ComponentProps, type ReactNode } from "react";
import { value, type Block, type Num, type Panel, type Vars } from "./core.js";
import { Line } from "./Line.js";

export interface Selection {
  title: string;
  choices: string[];
}

export interface PanelOptions {
  onAction?: (selection: Selection) => void;
  /** onAsk takes the question of an "ask" block; without it they are not shown. */
  onAsk?: (text: string) => void;
  actionLabel?: string;
  className?: string;
  Button?: "button" | ComponentType<ComponentProps<"button">>;
}

const prefixed = /^[¥￥$€£₩₹]$/;
/** say is a number for people, with its unit; a dash when it has no value. */
export function say(n: number, unit = "") {
  if (!Number.isFinite(n)) return "–";
  const digits = Math.abs(n) >= 1000 || Number.isInteger(n) ? 0 : Math.abs(n) >= 1 ? 2 : 4;
  const text = Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: digits });
  const sign = n < 0 && /[1-9]/.test(text) ? "−" : "";
  if (prefixed.test(unit)) return sign + unit + text;
  return sign + text + (/^[A-Za-z]/.test(unit) ? "\u00a0" : "") + unit;
}

/** inputs are the values the panel's inputs begin with. */
function inputs(blocks: Block[], into: Vars = {}): Vars {
  for (const b of blocks) {
    switch (b.type) {
      case "range": if (b.id !== undefined) into[b.id] = b.value ?? b.min ?? 0; break;
      case "number": into[b.id] = b.value ?? Math.min(Math.max(0, b.min ?? 0), b.max ?? Infinity); break;
      case "choice": into[b.id] = b.value ?? b.options[0].value; break;
      case "toggle": into[b.id] = +!!b.value; break;
      case "columns": b.columns.forEach(c => inputs(c, into)); break;
      case "tabs": b.panels.forEach(p => inputs(p, into)); break;
    }
  }
  return into;
}

/** NumberField lets a number be typed in full, and keeps it when it is one. */
function NumberField({ block, value, label, onChange }: {
  block: Extract<Block, { type: "number" }>; value: number; label: string; onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input id={label} type="number" inputMode="decimal" min={block.min} max={block.max} step={block.step ?? "any"} value={draft ?? value}
    onChange={e => {
      setDraft(e.target.value);
      const n = e.target.valueAsNumber;
      if (Number.isFinite(n) && n >= (block.min ?? -Infinity) && n <= (block.max ?? Infinity)) onChange(n);
    }}
    onBlur={() => setDraft(null)} />;
}

export function PanelView({ panel, onAction, onAsk, actionLabel = "Use selection", className = "", Button = "button" }:
  PanelOptions & { panel: Panel }) {
  // What was chosen, by an input's id or by the place of a block without one:
  // a panel only grows at its end, so both stay while it streams.
  const [state, setState] = useState<Record<string, number>>({});
  const scope = useId();
  const vars: Vars = { ...inputs(panel.blocks) };
  for (const id of Object.keys(vars)) if (Object.hasOwn(state, "#" + id)) vars[id] = state["#" + id];
  const choices: string[] = [];
  const choose = (key: string, n: number) => setState(prev => ({ ...prev, [key]: n }));

  function render(blocks: Block[], path = "", factor = 1): ReactNode {
    return blocks.map((b, i) => {
      const key = path + i;
      switch (b.type) {
        case "text": return <p key={key}>{b.text}</p>;
        case "figure": return <div key={key} className="loom-figure"><span aria-hidden="true">{b.icon}</span>{b.text}</div>;
        case "callout": return <p key={key} className="loom-callout" data-tone={b.tone ?? "info"}>{b.text}</p>;
        case "flow": return <ol key={key} className="loom-flow">{b.labels.map((label, j) => <li key={j}>{label}</li>)}</ol>;
        case "steps": return <ul key={key} className="loom-steps">{b.items.map((item, j) => {
          const done = !!state[key + "/" + j];
          return <li key={j}><label data-done={done || undefined}>
            <input type="checkbox" checked={done} onChange={() => choose(key + "/" + j, +!done)} />
            <span><strong>{item.title}</strong>{item.text && <small>{item.text}</small>}</span>
          </label></li>;
        })}</ul>;
        case "table": return <div key={key} className="loom-table"><table>
          <thead><tr>{b.rows[0].map((cell, k) => <th key={k}>{cell}</th>)}</tr></thead>
          <tbody>{b.rows.slice(1).map((row, j) => <tr key={j}>{row.map((cell, k) => <td key={k}>{cell}</td>)}</tr>)}</tbody>
        </table></div>;
        case "metrics": return <dl key={key} className="loom-metrics">{b.items.map((item, j) => <div key={j}>
          <dt>{item.label}</dt><dd>{say(value(item.value, vars), item.unit)}</dd>{item.note && <dd className="loom-note">{item.note}</dd>}
        </div>)}</dl>;
        case "range": {
          const own = b.id !== undefined;
          const at = own ? "#" + b.id : key;
          const n = own ? vars[b.id!] : state[key] ?? 1;
          const min = own ? b.min ?? 0 : 1;
          if (!own) factor = n;
          choices.push(own ? `${b.label}: ${say(n, b.unit)}` : `${b.label} × ${n}`);
          return <label key={key} className="loom-field"><span>{b.label}<b>{own ? say(n, b.unit) : "× " + n}</b></span>
            <input type="range" min={min} max={b.max} step={own ? b.step ?? (Number.isInteger(min) && Number.isInteger(b.max) && b.max - min >= 5 ? 1 : (b.max - min) / 100) : 1} value={n}
              style={{ "--loom-at": (n - min) / (b.max - min) * 100 + "%" } as React.CSSProperties}
              onChange={e => choose(at, e.target.valueAsNumber)} /></label>;
        }
        case "number":
          choices.push(`${b.label}: ${say(vars[b.id], b.unit)}`);
          return <div key={key} className="loom-row"><label htmlFor={scope + b.id}>{b.label}</label>
            <span><NumberField block={b} label={scope + b.id} value={vars[b.id]} onChange={n => choose("#" + b.id, n)} />{b.unit}</span></div>;
        case "choice": {
          const picked = b.options.findIndex(o => o.value === vars[b.id]);
          choices.push(`${b.label}: ${b.options[picked]?.label ?? ""}`);
          return <fieldset key={key} className="loom-choice"><legend>{b.label}</legend>{b.options.map((o, j) =>
            <label key={j}><input type="radio" name={scope + b.id} checked={j === picked} onChange={() => choose("#" + b.id, o.value)} />{o.label}</label>)}</fieldset>;
        }
        case "toggle": {
          const on = !!vars[b.id];
          choices.push((on ? "✓ " : "✗ ") + b.label);
          return <label key={key} className="loom-row">{b.label}
            <input type="checkbox" role="switch" checked={on} onChange={() => choose("#" + b.id, +!on)} /></label>;
        }
        case "ask": return onAsk && <Button key={key} type="button" onClick={() => onAsk(b.text)}>{b.label}</Button>;
        case "columns": return <div key={key} className="loom-columns">{b.columns.map((column, j) =>
          <div key={j}>{render(column, key + "." + j + ".", factor)}</div>)}</div>;
        case "tabs": {
          const selected = Math.min(state[key] ?? 0, b.labels.length - 1);
          choices.push(b.labels[selected]);
          return <div key={key} className="loom-tabs"><div role="group">
            {b.labels.map((label, j) => <Button key={j} type="button" aria-pressed={selected === j}
              onClick={() => choose(key, j)}>{label}</Button>)}
          </div>{render(b.panels[selected], key + "." + selected + ".", factor)}</div>;
        }
        case "bars": {
          const values = b.values.map((n: Num) => value(n, vars) * factor).map(n => Number(n.toPrecision(12)));
          const low = Math.min(0, ...values.filter(Number.isFinite));
          const span = Math.max(0, ...values.filter(Number.isFinite)) - low || 1;
          return <dl key={key} className="loom-bars">{values.map((n, j) => <div key={j}>
            <dt>{b.labels[j]}</dt><dd>{say(n, b.unit)}</dd>
            <i aria-hidden="true" data-below={n < 0 || undefined} style={{ left: ((Math.min(n, 0) || 0) - low) / span * 100 + "%", width: (Math.abs(n) || 0) / span * 100 + "%" }} />
          </div>)}</dl>;
        }
        case "line": return <Line key={key} block={b} vars={vars} say={say} />;
      }
    });
  }
  const content = render(panel.blocks);
  return <section className={"loom " + className} aria-busy={panel.partial}>
    <strong className="loom-title">{panel.title}</strong>
    {content}
    {choices.length > 0 && onAction && !panel.partial && <div className="loom-end">
      <Button type="button" onClick={() => onAction({ title: panel.title, choices })}>{actionLabel}</Button>
    </div>}
  </section>;
}
