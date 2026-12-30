# ContractFlow · Public portfolio demo

A sanitized, AI-assisted interactive demonstration of a legal operations dashboard. This standalone browser-only simulation is not the private application, a production service, or legal advice. It contains only invented organizations and mock contract metadata.

## What you can try

- Search the queue by agreement title, fictional counterparty or example record ID.
- Filter by lifecycle stage or deadline risk; the queue sorts by deadline.
- Create a fictional contract, select it, and advance it from Draft → Review → Approved → Executed.
- Inspect the simulated activity history. Reload to see local browser persistence.
- Reset the simulation to restore its five fictional fixtures.

**Do not enter real client, personal, confidential or sensitive information.** This demonstration stores the example state in the browser's local storage. Reset replaces that state; browser site-data controls can remove it entirely. Nothing is submitted to a server.

## Run locally for free

Tools: plain HTML, CSS, ES modules in JavaScript, optional Node.js for tests. No installation, package downloads, network APIs, accounts, external fonts, analytics, secrets or paid services.

From this repository's root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. A static server is necessary for JavaScript modules; opening the HTML with a file URL is not supported. Stop the server with Ctrl+C.

Run model tests (Node.js 20 or later):

```sh
node --test model.test.mjs
```

## Architecture and limits

`index.html` defines the semantic dashboard and intake dialog; `styles.css` adapts layout to mobile; `app.js` renders safe text nodes, handles interactions and stores data locally; `model.js` holds deliberately simplified deterministic fixtures, query filters and mock transitions. All dates and workflow events are simulation examples. The demo doesn't process documents, authenticate users, authorize role-specific actions, perform concurrent database transactions, or connect to the full private implementation. There are no third-party dependencies or copied private code. This AI-assisted portfolio demo is offered for inspection and personal learning.
