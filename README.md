# LoomKit

LoomKit renders interactive panels inside streaming assistant replies. The model writes JSON. A TypeScript parser validates each complete panel and a React renderer manages local state. The host decides how to display Markdown and what happens when someone confirms a selection.

## React integration

This private ESM package exports TypeScript source for bundlers. It uses React 19 and Marked 18 as peers. Use a single copy of React when linking the package locally.

~~~tsx
import { LoomKit } from "loomkit";

export function Reply({ text, busy, append }: {
  text: string;
  busy: boolean;
  append: (draft: string) => void;
}) {
  return <LoomKit content={text} streaming={busy}
    actionLabel="Add to draft"
    onAction={selection => append(JSON.stringify(selection))} />;
}
~~~

Pass the accumulated message on each update. The default text renderer escapes markup. Supply a trusted Markdown component receiving `{ text, streaming }` for rich text. The optional `Button`, `pending` and `className` props customize the host presentation. Omit `onAction` for a local-only view.

## Model contract

Use [prompt.txt](prompt.txt) in the agent instructions for appropriate turns. A reply may contain multiple top-level panels separated by ordinary paragraphs.

~~~markdown
Compare the price for your group.

```loomkit
{"title":"Group price","blocks":[
  {"type":"range","label":"Guests","max":8},
  {"type":"bars","labels":["Basic","Plus"],"values":[20,35]}
]}
```

The prices exclude tax.
~~~

Each range multiplies subsequent bars in its scope, including child tabs. Changing tabs preserves their separate state while mounted. Supported blocks are text, figure (emoji and caption), flow, table, range, bars and tabs. Tables have a header row. Tabs contain arrays of blocks and cannot nest. The legacy `versta-ui` fence is accepted for existing conversations.

Import `parts` and `parsePanel` from `loomkit/core` for a non-React renderer. A string segment is host text, a panel is validated data, and null signals an unfinished panel. Invalid or interrupted output falls back to text when streaming ends. Validate before using the lower-level `PanelView` directly.

Panel JSON is capped at 24,000 UTF-16 code units. Lists contain 1–16 items and labels up to 500 code units. Range maxima are integers from 2 to 1,000. Bars accept finite values from 0 to 10¹². The renderer never executes model code, fetches images or submits selections itself. Treat selections as untrusted text and keep actions under user control.

## Local development

With the declared development tools available, run `bun run typecheck`, `bun run test` and `bun run build`. The build emits ESM and declarations under `dist/`. There is no backend, account requirement or publishing step.
