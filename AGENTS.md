<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- SafeStep logic lives in `src/lib/safestep/` (data, scoring, classifier, reports); UI in `src/components/safestep/`. Why: keeps the scoring rules testable apart from the screens (`src/test/safestep-rules.test.ts`).
- Route paths in `route-geometry.ts` are static, traced once from OpenStreetMap; no routing or paid API is called at runtime. Why: zero paid APIs.
- Leaflet loads only through `React.lazy` behind `<ClientOnly>`. Why: it touches `window` on import and breaks server rendering.
- Visitors read approved community reports and insert pending ones from the browser, with no sign-in; pending/rejected reads and approve/reject go only through `moderation.functions.ts`, which checks the `MODERATOR_PASSCODE` secret before using the admin client. Why: anonymous by design, but unmoderated text must not be public.
