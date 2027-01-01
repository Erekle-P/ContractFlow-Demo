# ContractFlow · Public portfolio demo

A sanitized, AI-assisted interactive demonstration of a legal operations dashboard. This standalone browser-only simulation is not the private application, a production service, or legal advice. It contains only invented organizations and mock contract metadata.

## What you can try

- Search the queue by agreement title, fictional counterparty or example record ID.
- Use the deadline triage buttons to filter mock agreements: overdue, due today, due in 1–7 days, scheduled 8+ days out, and complete. Counts cover the entire fictional workspace and the queue shows calendar days overdue or remaining. Each button toggles a deadline filter and can be used with search and lifecycle filters. Priority sorting puts all incomplete work ahead of completed contracts; switch to earliest date to sort chronologically.
- Create a fictional contract, select it, and advance it from Draft → Review → Approved → Executed.
- Edit a Draft or Review contract's fictional title, counterparty or due date. Each actual edit increments the mock revision and records field-level before/after values in the activity history. Approved and Executed contracts are read-only.
- Try an illustrative stale-edit guard: open this exact demo address in two tabs in the same browser profile, select the same Draft or Review record in both, and open its edit form. Save an edit in tab A, then return to tab B. Its stale draft must be reloaded (or canceled) rather than silently replacing tab A's newer values.
- Inspect the simulated activity history. Reload to see local browser persistence.
- Reset the simulation to restore its five fictional fixtures.

**Do not enter real client, personal, confidential or sensitive information.** This demonstration stores the example state in the browser's local storage. Reset replaces that state; browser site-data controls can remove it entirely. Nothing is submitted to a server.

## Run locally for free

Tools: plain HTML, CSS, ES modules in JavaScript, optional Node.js for tests. No installation, package downloads, network APIs, accounts, external fonts, analytics, secrets or paid services.

From this repository's root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. The HTML and JavaScript module references use a shared release version query to avoid mixing cached assets after a static-site deployment. Bump that version together when shipping a new UI release. A static server is necessary for JavaScript modules; opening the HTML with a file URL is not supported. Stop the server with Ctrl+C.

Run model tests (Node.js 20 or later):

```sh
node --test model.test.mjs
```

## Architecture and limits

`index.html` defines the semantic dashboard, intake and edit dialogs; `styles.css` adapts layout to mobile; `app.js` renders safe text nodes, handles interactions and stores data locally; `model.js` holds deliberately simplified deterministic fixtures, query filters, mock transitions, revision checks and change history. The cross-tab guard compares browser-local snapshots and is best-effort only; localStorage has no atomic compare-and-swap, and simultaneous writes may race. It is not real multi-user concurrency control or an immutable audit log. Older demo records are upgraded in place without deleting their history. All dates and workflow events are simulation examples. The triage uses the browser-local calendar date as of each render, with date-only UTC arithmetic to avoid daylight-saving elapsed-hour surprises. Executed records are complete regardless of their old deadline; the date is a mock workflow deadline, not a real contractual obligation. No notifications or background scheduler are implied. The demo doesn't process documents, authenticate users, authorize role-specific actions, perform concurrent database transactions, or connect to the full private implementation. There are no third-party dependencies or copied private code. This AI-assisted portfolio demo is offered for inspection and personal learning.

## Learning exercise

Why do completed agreements stay at the bottom of a priority queue even if their original deadlines are in the past? Set a Draft agreement due today, check the triage counts after saving, switch to earliest date, and explain how the two orderings support different workflows. The two-tab revision exercise above also illustrates the importance of an atomic backend guard.
