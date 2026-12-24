# LoomKit

LoomKit renders interactive panels inside streaming assistant replies. The model writes JSON. A TypeScript parser validates it, a React renderer shows each block as it is finished and manages local state, and numbers follow the inputs without another request. The host decides how to display Markdown and what happens when someone confirms a selection.

## React integration

This ESM package exports TypeScript source for bundlers. It uses React 19 and Marked 18 as peers. Use a single copy of React when linking the package locally.

~~~tsx
import { LoomKit } from "loomkit";
import "loomkit/styles.css";

export function Reply({ text, busy, append }: {
  text: string;
  busy: boolean;
  append: (draft: string) => void;
}) {
  return <LoomKit content={text} streaming={busy}
    actionLabel="Add to draft"
    onAction={selection => append(JSON.stringify(selection))}
    onAsk={question => append(question)} />;
}
~~~

Pass the accumulated message on each update. The default text renderer escapes markup. Supply a trusted Markdown component receiving `{ text, streaming }` for rich text. The optional `Button`, `pending` and `className` props customize the host presentation. Omit `onAction` for a local-only view; `ask` blocks are shown only with `onAsk`. Set `--loom-fg`, `--loom-muted`, `--loom-line`, `--loom-fill`, `--loom-surface`, `--loom-accent` and `--loom-radius` on the panel to fit the host. Colours follow `color-scheme`.

## Model contract

Use [prompt.txt](prompt.txt) once in the agent instructions. A reply may contain multiple top-level panels separated by ordinary paragraphs.

~~~markdown
Compare the price for your group.

```loomkit
{"title":"Group price","blocks":[
  {"type":"range","id":"guests","label":"Guests","min":1,"max":8},
  {"type":"bars","labels":["Basic","Plus"],"values":["guests*20","guests*35"],"unit":"$"}
]}
```

The prices exclude tax.
~~~

| Blocks | |
|---|---|
| Content | `text`, `callout`, `figure` (emoji and caption), `flow`, `steps` (a checklist), `table` (first row is the header) |
| Numbers | `metrics`, `bars`, `line` (values over labels, or a formula over `x`) |
| Inputs | `range`, `number`, `choice`, `toggle`, each with a unique `id` |
| Layout and actions | `columns`, `tabs` (neither nests), `ask` |

Inputs, metrics and asks that come in a row take as many columns as the panel has room for, by its width and their text.

A value in `metrics`, `bars` or `line` is a number or an expression over input ids: `+ - * / %`, comparisons, `min max round floor ceil abs sqrt pow if`. Expressions are parsed, never evaluated as code, and limited to 200 characters. A panel that names an unknown id is invalid. A value without a result, such as a division by zero, is shown as a dash.

A `range` without an `id` multiplies the bars after it, as in version 0.1. The legacy `versta-ui` fence is accepted for existing conversations.

Import `parts` and `parsePanel` from `loomkit/core` for a non-React renderer. A string segment is host text, a panel is validated data, a panel with `partial` is still being written, and null is one with nothing to show yet. Invalid or interrupted output falls back to text when streaming ends. Validate before using the lower-level `PanelView` directly.

Panel JSON is capped at 24,000 UTF-16 code units, a list of blocks at 24, other lists at 16 (table rows 60, line labels 100, series 4) and text at 500 code units. Numbers stay within ±10¹². The renderer never executes model code, fetches images or submits selections itself. Treat selections as untrusted text and keep actions under user control.

## Local development

With the declared development tools available, run `bun run typecheck`, `bun run test` and `bun run build`. The build emits ESM and declarations under `dist/`. There is no backend, account requirement or publishing step.
