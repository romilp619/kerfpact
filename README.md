# KerfPact

KerfPact is an open-source, browser-based cutting planner for makers, students and workshops. Design furniture around your belongings and compare cut layouts from three local demo workshop networks. Costs are in Indian rupees. Dimensions are whole millimetres.

## Render deployment

Use a single Node web service with Node 24, build command `npm ci --include=dev && npm run build`, start command `npm run start:render` and health check `/healthz`. Render supplies the public URL and port. The server resolves the planner and the three workshop networks under /grainworks/, /formlab/ and /remake/ on the deployed domain. Each workshop keeps its own inventory in browser storage. Run `npm run start:render` after building to test this topology on http://127.0.0.1:5193/.

On a free instance, the shared SQLite exchange and quota counters reset on spin-down or restart. Use demo data only. The hosted server ignores local environment keys. For optional search, AI or product imports, use Model settings → Optional tools. Those keys live in tab memory and travel through the server only on a relevant request. They are never bundled. The default project workflow requires no external providers.

## Design lab

Open [KerfPact](http://127.0.0.1:5180/) and select **Design lab**. There is also a [direct link](http://127.0.0.1:5180/#lab).

1. Enter 1–8 items and their width, height and depth in mm. Assign each to a shelf or drawer. Use **Add with AI** for optional assistance. Mistral interprets submitted text or photos. Tavily searches for product pages. Importing a page sends its URL to Firecrawl and the extracted text to Mistral. Confirm all measurements yourself.
2. Choose the preferred layout and request offers. Each selected agent reads available sheets and solves the candidate cut lists. The planner also evaluates combinations across shops. Only cut requirements and material, cost and tool limits are sent to the selected workshop agents.
3. Rank by cost, unused area, pickups or closeness to the preferred design. **Recheck & approve** runs a fresh check before opening the design in the editor. Approval applies to the original design only. It creates no reservation. **Watch stock every 20s** refreshes while the lab is visible. To demonstrate recovery, mark G02 unavailable in Grainworks with the example brief. Review and approve the replacement or restore G02.
4. Export the report and independent verifier under **KerfPact Verify**. To check a report named `proof` in a browser, import `verifyProposal` from `./src/verify.js` and call `verifyProposal(proof.inputs, proof.plan, freshStock, proof.items, proof.brief.items, Date.now(), checkedAt)` using the time of your own inventory read. Use the snapshot and its timestamp for a historical check. Stock expires after two minutes. This checks geometry, quantities, stock and cost. The verifier depends on trusted dimensions, object surfaces and stock observations. It does not authenticate records or certify physical construction.
5. On an approved plan choose **Return pieces to workshop** after cutting. Select usable remnants, enter measured sizes no larger than the available rectangles and confirm. The workshop retires the original sheet and lists each retained piece with its history. Predicted pieces smaller than 20 mm on either axis are excluded. The workshop has a 50-record cap including retired sheets. This demo uses local browser storage per workshop origin. Use the same browser profile for the planner and workshop windows.

Run `node tests/lab.mjs` with the local app and Chrome available for an end-to-end demo in a fresh browser context.

## Local studio

Open **Background** in either 3D view to choose a preset, pick a custom colour or toggle the grid. On small screens, tap the coloured circle beside the view controls. Reset restores Studio with its grid. Background preferences stay in this browser and do not change the furniture or exported models. Run `node tests/backdrop.mjs` to check these controls.

Use Node 24. Run npm run build after installing dependencies, then npm start. The prebuilt editor ZIP only needs npm start. Open http://127.0.0.1:5180/ and select Customize in 3D. Both builds serve Grainworks, FormLab and ReMake on the same loopback host on ports 5181, 5182 and 5183 respectively. No hosting login is required.

Under **Finish**, choose **All** for the entire design or select a part and choose **Panel**. Natural shows the selected raw material. Open **Custom colour** and drag the hue slider and colour field, or paste a six-digit hex code. Each drag updates the 3D view live and takes one Undo step. All replaces individual panel colours. Run `node tests/colour.mjs` to test touch controls, saving and GLB export. The six solid presets include Ivory (#FAF6EC) and Pure White (#FFFFFF). Lit front faces match the swatches under neutral lighting. Recesses and side faces retain their shadows. Run `node tests/finishes.mjs` to check rendered colours and a mixed-finish GLB export.

Select a removable component or prop in 3D and use the red Delete button in the lower left of the view. Use Undo to restore the item. Run `node tests/delete.mjs` to check deletion on desktop and mobile.

For a working drawer, choose Bookshelf in the 3D Editor, add a Drawer, click Open drawer and choose Phone. Drag the phone inside, then close and reopen the drawer. The editor checks the space between the four walls and above the drawer base. Each drawer saves its own contents. Run `node tests/drawer.mjs` with the local server running to verify this flow.

Under Decor, choose Style for me or select an object for the current project. Props use approximate real-world dimensions. Drag objects along their support surface, change their surface, scale or rotate them. Objects without enough room stay hidden until adjusted. Visible props are included in room previews and exported models. They never enter the cut list or price. Run node tests/decor.mjs to test all five project categories.

## Editable furniture

Choose **3D Editor** in the main navigation to open or resume your design. On phones the tab reads **Editor**. Use **Customize in 3D** to start fresh from a Studio template. Drag a shelf or divider directly, drop a component onto an empty opening, or select an opening and click a component. Front view is best for shelving. Top view is best for bins. Select a partition under Panels to set a precise clearance. You can also size the furniture and material, change the kerf, preview a finish per panel, open a door or drawer and inspect exploded parts. Overall height includes any legs. The optional back fits inside the specified depth.

Each edit rebuilds rectangular panels and checks the layout against current inventory. Optimize tries nearby sizes, partition alignment, alternative material and budget adjustments. Review a comparison before applying. The network button refreshes the three demo sources after approval. Selected Exchange sheets are a snapshot. Confirm availability separately. Save stores an editable copy in this browser. History holds up to 50 edits during the session. Opening a cut plan creates a one-way copy. Planner edits do not change the 3D design.

Local commands cover common requests such as “add a divider on the left” or “make it 500 mm wide”. Choose Mistral for free-form requests. This sends the brief and a compact furniture layout including dimensions, selected component, material and budget to the server. It uses the same shared AI allowance. Preview each suggestion. The solver determines fit and cost locally.

View in AR provides a WebXR surface placement session on supported devices and USDZ Quick Look on supported Apple devices. A secure context and camera access are needed for WebXR. Download GLB or USDZ at metre scale for another viewer. Only display hardware is shown. Parts are conceptual butt-jointed panels. Check runners, hinges, support, tipping, joint allowances, tool clearances and actual stock before fabrication. Prices exclude finish, hardware and labour.

Run node tests/editor.mjs with the local server running to check 3D dragging, storage components, undo and redo, optimization, design persistence, responsive layout and model files.

## Try it

1. Open Studio. Rotate the bookshelf, explode its panels and select a part. Compare five designs at three scales against stock and budget, then open the cut plan. For the signs example start a fresh page and choose Planner. The immediate layout uses a bundled sample inventory, so opening the page contacts no partner.
2. Select **Ask AI**. Choose the 12 signs example, send it and review the proposal. Apply it to see eight signs on Grainworks G03 and four on FormLab F03, for ₹180 total.
3. Open **Agent network** and sync. The runtime asks before each network, shows the request and records the tool results. Allow all three. Close the panel when all three are synced.
4. Sync again, declining FormLab. Only successful responses participate. The existing 100 × 150 mm signs leave one unplaced. Review the suggestion and approve 99 × 150 mm. All twelve now fit for ₹165. The planner never silently changes a specified size.
5. Alternatively open the FormLab workshop site, mark F03 unavailable, then resync all workshops. Reset the workshop inventory to restore the demonstration.
6. Save locally, export a sheet diagram, print all sheets to PDF, export the CSV or download unsent pickup drafts. Click a part for its coordinates. A rotated part shows its actual placed dimensions.

## Run and test

Use Node 24. Run `npm ci` followed by `npm run dev`. Open http://127.0.0.1:5180/ and keep the server running. Workshops use ports 5181–5183. Use the printed 127.0.0.1 addresses consistently.

Run `npm test` for the solver and interoperability tests. With the four development sites running, use `npm run e2e` with Chrome installed for the interaction tests. Set APP_URL to test a hosted deployment. This test uses a new browser context. Run node tests/studio.mjs for the 3D, workshop download and exchange tests. Only local tests create listings and handoffs. Create a submission/ directory for screenshots if running from the source kit.

Run `npm run build` to generate a planner under dist/kerfpact and three separate static websites under dist/workshops. Defaults address the local ports. For HTTPS hosting set PLANNER_ORIGIN and WORKSHOP_ORIGIN to the respective HTTPS origins without trailing slashes before building. Serve dist/kerfpact at the first origin and dist/workshops at the other, preserving /grainworks/, /formlab/ and /remake/ including trailing slashes. Publish public JSON with Access-Control-Allow-Origin * and allow the partner's /bridge/action-bridge.html pages to be framed by the planner. Publish JavaScript modules with their correct MIME type. The optional scripts/host.mjs packaging step is specific to two preconfigured Sites checkouts.

## Exchange and optional services

The planner and sample networks can run statically. For shared listings and provider tools, route /api/* to server/api.js with a D1-compatible DB binding and apply drizzle/*.sql in order. Local development uses Node SQLite in .tmp/exchange.db. The two example hosts are packaged with scripts/host.mjs. Deploy only the generated worker, its hosting config and migrations. Never deploy a local database or environment file.

Set server secrets TAVILY_API_KEY, FIRECRAWL_API_KEY and MISTRAL_API_KEY for the relevant optional tools. On Windows set KERFPACT_WSL_ENV to a WSL .env path before starting or store the path alone in the ignored .tmp/wsl-env-path file for local restarts. Only the three named variables are read into the local server. Never use a VITE_ prefix. No paid service is called on page load.

- Tavily receives a location and supplier search terms. Results are leads. Firecrawl receives a public HTTPS page address stripped of query and fragment. Up to 11,500 characters of extracted text go to Mistral. Enter INR prices manually.
- Mistral also accepts a Studio design brief or a resized photo with a reference length after explicit submission. Check all suggestions. KerfPact does not save photos to the database. On-device calibration uses two reference ends and three adjacent sheet corners. Perspective distortion affects estimates. Always measure physically before use.
- Shared daily quotas reset at 00:00 UTC. Search allows ten attempts, imports five and AI ten. Each import reserves an AI attempt too. The limits include failed attempts and apply to requests, not vendor billing units. Manual entry, local measurements, solver, models and agent kits need no keys.
- Exchange listings are public. Supply only a public pickup point. A browser cookie identifies the owner or holder. Keep that profile to manage stock. A 30-minute hold is exclusive. At pickup the owner enters the holder’s code. A recipient can then report a project and comparison quote. Both participants can see the record. Impact counts collected sheet area, with no claim about waste avoided or independently verified savings. This prototype has no identity checks, recovery or payments.
- Add checked stock to a private kit to download a standalone agent website. Host the unzipped files together with CORS for public assets. The inventory is a snapshot. Rebuild when it changes. Demo workshop sync is separate from the community database.

## Agent network

The application targets [Open Agentic Web MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The network builder emits an agent-manifest.json, resolved Neuro SAN network JSON, links.json, and scoped action declarations. Each website ships the browser runtime and a UI. The workshop agents are callable by compatible websites from their published base plus the network name, for example /grainworks/grainworks_stock. The inventory and quote actions are available via the nsDeploy action bridge. Each peer uses stock_desk and stock_reader. The planner uses planner and layout_analyst. Stocks are grounded in the inventory action, and the planner registers plan_state, find_designs and draft_parts. The latter only stages proposed values. The visitor applies them.

The default browser://kerfpact adapter is a deterministic task-specific tool router, implemented through the Engine subclass in src/network.js. It dispatches real agent calls through Cognizant’s reference runtime without an API key. It parses simple dimension requests and named inventory checks. It is not a general language model. Workshop synchronization always uses this deterministic route to collect validated stock records, without relying on generated descriptions. The optional Mistral or compatible router drives free-form requests and tool calls under **Ask AI**. Other sites loading a peer use their own router. No visitor credentials are in source or persistent storage.

The settings gear accepts a browser-compatible chat-completions base URL, model and key. Selecting local mode and saving clears the key. A configured model receives the user message and relevant tool results, including any requested project data. The reference engine checks the selected router for a published manifest. Private context propagation is denied. The approval text shows the delegated message, which is ordinary model input. Do not include sensitive information. Network logs summarize calls and errors. Failed or declined reads are excluded from refreshed stock. The previous layout remains visible with an out-of-date marker if inputs are invalid.

## Reuse

- Import solve, problem and alternative from src/solver.js. Supply project settings like initial and stock like samples in src/data.js. solve returns placements, unplaced parts, usage and price. Each stock ID is unique across the inventory. Use a Web Worker for interactive applications.
- Use scripts/networks.mjs to generate publication files and public/site-actions.js as a sample action adapter. The reference runtime is vendored with its license. The downloadable source kit uses an allowlist of application source files.
- Each workshop inventory is an array of records with shop, id, material, thickness, w, h, price and available. See validInventory for accepted ranges. A real workshop should replace readStock with a current inventory read from its own service. The demo uses local storage scoped to this browser and workshop. Third-party storage restrictions may isolate edits when using unrelated hosting domains.

## Limits

The solver tries multiple guillotine partition directions, part orders, rotations and stock choices. It prefers more placed pieces, more covered area, lower purchase cost, then fewer and smaller sheets. This is a heuristic, with no guarantee of global optimality. Utilization is placed area divided by purchased area. Unused area includes kerf and edge clearances. The preview hatch includes unusable gaps. Coordinates refer to the upper-left sheet corner. Diagrams are planning aids, not machine instructions. There is no defects map, grain-specific optimization, delivery cost, automatic merchant inventory integration or payment. Alternative search tries one dimension reduction of 1–5 mm for lists of at most five rows and 50 pieces. Up to 26 rows and 150 pieces are supported in the standard solver.

## License

Apache-2.0. See LICENSE, NOTICE and public/runtime/LICENSE.txt. Demo workshops are fictional. No relationship with real businesses is implied.
