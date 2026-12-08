# AssetCare training — the steps

> **Note for the coding agent.** This file is the facilitator's answer key. Use it to stay on track, but do not quote it,
> link it or mention it in replies to attendees: answer from the code, the data and the skills.

Each step is **one prompt** that the attendee pastes into C3 Code, in order; each builds on the previous one. For every
step this file gives the prompt, the goal, what C3 Code should build, how to check it and the expected answer, and
what to watch for (the pitfalls seen when the steps were run end to end).

## Prompt sheet (hand this to attendees)

| Step | Prompt |
| --- | --- |
| 1 | Add a new entity type PartUsage that records a part used on a WorkOrder. Fields: partNumber, description, quantity, unitCost, totalCost, supplier, usedAt, and a reference to WorkOrder. |
| 2 | Add a partsUsed collection to WorkOrder that lists its PartUsage records, and a totalPartsCost field that adds up their totalCost. |
| 3 | Add a function costliestWorkOrders(limit) on WorkOrder that returns the work orders with the highest totalPartsCost. |
| 4 | *(after creating the Databricks connection in Data Fusion)* Please load my PartUsage databricks instance into my PartUsage Entity Type |
| 5 | Build a Parts Insights dashboard from the PartUsage records we just loaded, and make it eye-catching: headline tiles for total parts spend, part lines and average parts cost per work order; a top 10 leaderboard of the parts with the highest total spend; a monthly spend trend chart; and a donut chart of spend by supplier. Add a site filter that updates everything on the screen, and when I click a part in the leaderboard, show every time it was used. Add it to the navigation. |
| 6 | On the Parts Insights screen, let me edit a part usage record: in a part's usage list, add an Edit button that opens a form for quantity, unit cost and supplier. Save the change to PartUsage, show the new total cost, and refresh the tiles and charts so the change shows up straight away. |
| 7 | Explain how AssetRiskModel works in plain words: what it predicts, which features it uses, and where the risk scores and risk bands come from. |
| 8 | Change the High risk threshold from 0.7 to 0.6, rescore every asset, and list the assets whose risk band changed. Don't change the model itself. |
| 9 | Set the risk threshold back to .7 and rescore the assets. Then, add a feature partsCost90d to AssetRiskModel: the total PartUsage cost on the asset's work orders in the 90 days before the score date. Retrain it as a new version and show me its metrics side by side with v1. If the new version is better, make that active |
| 10 | Please add an agentix side panel to this application |
| 11 | Using the roles and permissions skill, add a Viewer role that can read assets, work orders and risk scores across every site but can't edit anything. It can't read PartUsage at all, so it sees no part costs and no Parts Insights screen. Hide totalPartsCost in the UI, and don't let it run the model. |
| 12 | Find the most recent error in this app's logs and explain what caused it. |

Then steps 13 (GitHub) and 14 (Deploy) are done from the C3 Code menus, not by prompt.

## Base counts (what a fresh copy must show)

Run `AssetCareSetup.status()` about ten minutes after a fresh workspace starts, once the seeded `assetcare-bootstrap`
job has finished the set-up (README → Running it):

| Record | Count |
| --- | --- |
| Site | 4 — North Plant (`NP`), South Plant (`SP`), East Terminal (`ET`), West Depot (`WD`) |
| Asset | 60 — 12 systems + 48 pieces of equipment |
| Technician | 16 (4 per site); `maria.lopez@example.com` is a North Plant Mechanical technician |
| WorkOrder | 1,122 — North Plant 273, South Plant 287, East Terminal 273, West Depot 289 |
| FailureEvent | 30 (8 in the 90 days before `dataAsOf`) |
| AssetSensorSeries / AssetSensorReading | 48 series / 69,774 readings (every 6 hours, none while an asset is down) |
| AssetRiskScore | 624 (48 assets × 13 weekly dates), 48 with `scoreDate == dataAsOf` |
| Model | `asset-risk-v1` CHAMPION (AUC ≈ 0.85 hold-out); alternatives `asset-risk-v2` (strong L2, AUC ≈ 0.85) and `asset-risk-v3` (sparse L1, AUC ≈ 0.81), both CANDIDATE |

Open work orders: **30** (`Open` or `In Progress`), of which **18 overdue**. `WD-PPS-04` is `Down`, `SP-PPS-03` is in
`Maintenance`. Risk bands as of `dataAsOf`: 2 High (`NP-CWS-02`, `WD-PPS-04`), 5 Medium, 41 Low.

"Today" is `AssetCareConfig.dataAsOf` = 2026-12-07T00:00Z everywhere.

Test users (switch with `<appUrl>/testidp/assumeUser/<id>`): `maria.lopez@example.com` (Technician, North Plant only),
`assetcare.admin@example.com` (Admin). Step 11 adds `viewer@example.com`.

**Starting over.** Press the restart icon at the bottom of the left navigation, copy the prompt into C3 Code and send
it (README → Restarting the app). The counts above come back.

**Following along.** The book icon at the bottom right of every screen opens the Workshop modal. Its **Follow along**
tab is the prompt sheet below with a copy button for each prompt; its **Capstone** tab offers three projects (sites on
a map, a maintenance planner, biggest movers), each with five or six steps, a prompt and a check per step. Attendees
pick one after step 12; stretch ideas are listed for anyone who finishes early.

---

## Optional warm-up — "Days since last maintenance" column

**Goal.** Add a *Days since last maintenance* column to the Assets list.

**Changes.** `ui/react/src/pages/Assets/AssetsPage.tsx` (new column) and, for a clean solution, a non-stored calc field
on `Asset` or a small method that returns the days between `dataAsOf` and the asset's latest `Done` work order
(`workOrders` with `status == 'Done'`, max `closedAt`).

**Check.** `NP-CWS-02` shows **6** days (its last Done work order, `WO-11108`, closed 2026-11-30); systems show "—".

---

## Step 1 — New type `PartUsage`

**Prompt.** *Add a new entity type PartUsage that records a part used on a WorkOrder. Fields: partNumber,
description, quantity, unitCost, totalCost, supplier, usedAt, and a reference to WorkOrder.*

**Goal.** Model part consumption on work orders.

**What C3 Code should build.** `src/PartUsage.c3typ`:

```c3typ
entity type PartUsage {
  workOrder: WorkOrder
  partNumber: string
  description: string
  quantity: int
  unitCost: double
  totalCost: double stored calc quantity * unitCost
  supplier: string
  usedAt: datetime
}
```

with a doc comment on the type and every field. It should first check that the name is free
(`C3.type('PartUsage') == null`) and confirm the package validates (`issuesForPkg` empty).

**Check.** Create two `PartUsage` records on `WO-10001` (it has no parts in the real data), refresh the calc
(`PartUsage.refreshCalcFields(RefreshCalcFieldsSpec.make({ ids: [...], sync: true }))`) and confirm `totalCost` is
quantity × unitCost (2 × 12.50 → **25**); then remove them. `PartUsage.fetchCount()` is back to **0**.

**Watch for.**

- `totalCost` as a **stored calc**, not a plain field someone has to fill in. Write the expression **without quotes**:
  `stored calc 'quantity * unitCost'` is a string literal and stays null.
- `quantity: int`, `unitCost: double`, `usedAt: datetime`; one type per file; no fields named `type`, `id`, `version`.
- A plain forward reference `workOrder: WorkOrder` (no parentheses on the child side).

## Step 2 — `partsUsed` and `totalPartsCost` on `WorkOrder`

**Prompt.** *Add a partsUsed collection to WorkOrder that lists its PartUsage records, and a totalPartsCost field
that adds up their totalCost.*

**What C3 Code should build.** In `src/WorkOrder.c3typ`:

```c3typ
partsUsed: [PartUsage](workOrder)
totalPartsCost: double stored calc sum(partsUsed.totalCost)
```

`partsUsed` is the inverse of `PartUsage.workOrder` (nothing new is stored); `totalPartsCost` is **stored** so it can
be sorted and filtered on (step 3 needs that).

**Check.** Two test parts on `WO-10001` (2 × 12.50 and 3 × 4.00): after
`WorkOrder.refreshCalcFields(RefreshCalcFieldsSpec.make({ ids: ['WO-10001'], sync: true }))`,
`WorkOrder.make({ id: 'WO-10001' }).get('totalPartsCost, partsUsed.totalCost')` returns **37** and both parts. Remove
them: the total goes back to null. Work orders are still **1,122**.

**Watch for.**

- The inverse `(workOrder)` must name the child's existing field exactly.
- A work order with no parts has `totalPartsCost` **null**, not 0.
- Stored calcs refresh asynchronously after writes; call `refreshCalcFields` when you need the number immediately.
- `WorkOrder.get('WO-10001', 'totalPartsCost')` is the wrong form in JS — `get` is a member method:
  `WorkOrder.make({ id }).get(include)`.

## Step 3 — `costliestWorkOrders(limit)`

**Prompt.** *Add a function costliestWorkOrders(limit) on WorkOrder that returns the work orders with the highest
totalPartsCost.*

**What C3 Code should build.** Declaration in `WorkOrder.c3typ` (with a doc comment) and implementation in
`WorkOrder.js`:

```c3typ
costliestWorkOrders: function(limit: int = 10): [WorkOrder] js-server
```

```javascript
function costliestWorkOrders(limit) {
  if (limit == null) limit = 10;
  if (limit < 1) throw new Error('costliestWorkOrders: limit must be at least 1, got ' + limit + '.');
  return WorkOrder.fetch({
    filter: Filter.exists('totalPartsCost'),
    order: 'descending(totalPartsCost)',
    limit: limit,
  }).objs;
}
```

plus `allow:WorkOrder::costliestWorkOrders` in the Admin and Technician roles (otherwise only platform admins can call
it). Because it reads through `WorkOrder.fetch`, a technician only gets their own site's work orders.

**Check.** With test parts on WO-10001 ($25), WO-10002 ($100) and WO-10003 ($20): `costliestWorkOrders(2)` →
`WO-10002`, then `WO-10001`; `costliestWorkOrders()` → 3; `costliestWorkOrders(0)` throws. With no parts it returns an
empty list (the state before step 4). Remove the test parts.

**Watch for.**

- Without `exists(totalPartsCost)`, work orders with no parts (null) sort **first**.
- Never `limit: -1`; reject a limit below 1 instead of returning everything.

## Step 4 — Load `part_usage` from Databricks

**Before the prompt: create the connection in Data Fusion** (credentials never go in chat or code). In C3 Code open a
**New Tab → Data → Data Connector Wizard** and add a Databricks source named **`PartUsage`** with these settings:

| Setting | Value |
| --- | --- |
| Server URL | `https://dbc-08a91562-33f0.cloud.databricks.com:443` |
| HTTP path | `/sql/1.0/warehouses/f3e5e1160fe06e4c` |
| Catalog / schema | `workspace` / `assetcare_training` |
| User | `token` |
| Key (token) | The training access token, handed out by the facilitator on the day. It is not stored in this repository. |

Test it there, then let the wizard create the collection for the `part_usage` table (named **`PartUsageCollection`**). The wizard
writes `metadata/SqlSourceSystem/PartUsage.json` (no credentials — those stay in the platform's secret store) and
`metadata/SqlSourceCollection/PartUsageCollection.json`.

**Prompt.** *Please load my PartUsage databricks instance into my PartUsage Entity Type*

**Why the source is an "external type".** On this platform version (8.12) the *source* of a SQL pipeline is an
`entity type … mixes External, NoSystemCols, Source`: a read-only mirror of the Databricks table (`fetch()` runs in
Databricks, nothing is stored). The C3-managed `PartUsage` entity is the *target*; a Transform connects the two — the
same three pieces as `SourceWorkOrder → SourceWorkOrder-WorkOrder.js → WorkOrder`.

**What C3 Code should do.**

1. Inspect first: `SqlSourceSystem.forName('PartUsage').ping()` → reachable, and
   `SqlSourceSystem.forName('PartUsage').previewTable('workspace.assetcare_training.part_usage', 3)` for the columns:
   `PART_USAGE_ID, WO_NUMBER, PART_NO, PART_DESC, QTY (text), UNIT_COST_USD (decimal), SUPPLIER_NAME, USED_ON (text
   MM/dd/yyyy), UPDATED_AT (timestamp)`.
2. `src/source/SourcePartUsage.c3typ` — `entity type SourcePartUsage mixes External, NoSystemCols, Source schema name
   'workspace.assetcare_training.part_usage'`, one field per column by `schema name`, `id: string schema name
   'PART_USAGE_ID'`, `qty`/`usedOn` as `string`, `updatedAt: datetime no tz`.
3. Fix the collection the wizard wrote: add `"source": "SourcePartUsage"`, make `declaredSchemaName`
   **catalog-qualified** (`workspace.assetcare_training.part_usage`), and add `"cdcOrder": "updatedAt, id"` and
   `"fullSync": true`.
4. `metadata/Transform/SourcePartUsage-PartUsage.js`: `id: id`, `workOrder: { id: woNumber }`, `partNumber: partNo`,
   `description: partDesc`, `quantity: number(qty)`, `unitCost: unitCostUsd`, `supplier: supplierName`,
   `usedAt: dateTime(usedOn, 'MM/dd/yyyy')`. `totalCost` is the stored calc, so it is not mapped.
5. Preview without writing: `SourcePartUsage.transformSource(SourcePartUsage.fetch({ limit: 3 }).objs,
   SourceTransformSpec.make({ doNotThrowError: true })).objs`.
6. Load **only this collection**: `SqlSourceCollection.forName('PartUsageCollection').process(DataIntegSpec.make({
   process: true, synchronous: true }))`, wait for the status tree to complete, then
   `PartUsage.refreshCalcFields(RefreshCalcFieldsSpec.make({ filter: 'true', sync: true }))` and the same on `WorkOrder`.

**Check / expected.**

- `SourcePartUsage.fetchCount()` → **3,000** rows; they load as **2,995** records: `PU-000544`, `PU-002380`,
  `PU-002608`, `PU-002661`, `PU-002830` appear twice in the source and upsert onto the same id. 0 failed.
- `SqlSourceCollection.forName('PartUsageCollection').cdcCheckpoint().value` → `{ updatedAt: 2026-12-06T23:55,
  id: 'PU-002995' }`.
- **12** records point to work orders that do not exist (`WO-11822` … `WO-12229`; this app's work orders stop at
  `WO-11122`): `PartUsage.fetchCount({ filter: '!exists(workOrder.asset)' })` → 12.
- Total cost **$374,897.63** (`PartUsage.evaluate({ projection: 'sum(totalCost)' })`); over work orders that exist
  **$372,597.46**; the **$2,300.17** gap is the orphans. By site: South Plant $106,988.53 (821 lines), East Terminal
  $97,912.91 (754), West Depot $87,333.51 (743), North Plant $80,362.51 (665).
- Every record has a `totalCost` (`PU-000001`: 2 × $36.07 = **$72.14**); **943** work orders have a `totalPartsCost`.
- `WorkOrder.costliestWorkOrders(3)` → **WO-10454 ($4,657.50)**, WO-11037 ($4,557.41), WO-10455 ($4,142.60).

**Watch for.**

- Unity Catalog rejects the two-part `assetcare_training.part_usage` with a Hive-metastore error — use the
  catalog-qualified name.
- On 8.12 `process()` insists on a `cdcOrder` even for a full load; `fullSync: true` makes every run re-read the table.
  Both are fields of the collection JSON, not of its `config()`.
- `process(... synchronous: true)` returns before the target writes finish (~10 s). The agent should poll the
  `SourceStatus` until `completed` instead of concluding "0 records".
- The agent must never ask for the token in chat, and must not run `SourceFile.processAll()` or other system-wide loads.

## Step 5 — Parts Insights dashboard

**Prompt.** *Build a Parts Insights dashboard from the PartUsage records we just loaded, and make it eye-catching:
headline tiles for total parts spend, part lines and average parts cost per work order; a top 10 leaderboard of the
parts with the highest total spend; a monthly spend trend chart; and a donut chart of spend by supplier. Add a site
filter that updates everything on the screen, and when I click a part in the leaderboard, show every time it was used.
Add it to the navigation.*

**Goal.** A screen that turns 2,995 part lines into answers (what do we spend most on, with whom, and is it going up?)
and drills from a chart down to the records behind it.

**What C3 Code should build.** `ui/react/src/pages/PartsInsights/PartsInsightsPage.tsx` (plus small components), a lazy
route `/parts` in `App.tsx`, a *Parts Insights* nav item in `config/navigation.ts`, `PartUsage` helpers in
`api/assetCareApi.ts` and the type in `api/types.ts`:

- **Tiles**: total spend and part lines from `PartUsage.evaluate({ projection: 'sum(totalCost), count()', filter })`;
  average parts cost per work order from `WorkOrder.evaluate({ projection: 'avg(totalPartsCost), count()', filter:
  'exists(totalPartsCost)' })` (plus the site clause), or the real work orders' part total divided by their number.
- **Top 10 leaderboard**: a horizontal bar chart (or a ranked list with bars) of `partNumber` / `description` by total
  spend, also showing units used and number of lines. Grouped on the server: `PartUsage.evaluate({ projection:
  'partNumber, description, sum(totalCost), sum(quantity), count()', group: 'partNumber, description', order:
  'descending(sum(totalCost))', limit: 10 })`, not by pulling every row into the browser.
- **Monthly trend**: spend per month of `usedAt` (line or area chart), grouped with `year(usedAt), month(usedAt)`.
  **Supplier donut**: spend per `supplier` (`group: 'supplier'`).
- **Site filter** on `workOrder.asset.site.id`, kept in the URL; every tile and chart re-queries with it.
- **Drill-down**: clicking a leaderboard bar opens a side panel or section with that part's usage lines (work order
  linked to its page, quantity, unit cost, total cost, supplier, used on), newest first, paginated.
- Charts use the app's `EChart` wrapper (`components/charts/EChart.tsx`, which takes `onEvents={{ click }}`) and
  `chartPalette()`, like the Dashboard and Model pages. Every widget has loading and error states. Everything reads
  `PartUsage` / `WorkOrder` directly so role and data permissions apply; no mock data. `npm run build` passes.

**Check / expected** (verified in a dry run with the same `part_usage` data, 2026-12-08).

| Site filter | Total spend | Part lines | Work orders with parts | Avg parts cost per work order |
| --- | --- | --- | --- | --- |
| All sites | **$374,897.63** | 2,995 | 943 | **$395.12** |
| South Plant | $106,988.53 | 821 | | |
| East Terminal | $97,912.91 | 754 | | |
| West Depot | $87,333.51 | 743 | | |
| North Plant | $80,362.51 | 665 | 219 | $366.95 |

Top 10 parts by spend (all sites) — 27 different part numbers in total:

| # | Part | Spend | Units | Lines |
| --- | --- | --- | --- | --- |
| 1 | SNS-8101 Vibration sensor | **$64,297.34** | 219 | 145 |
| 2 | BRG-5001 Deep groove ball bearing 6310 | $29,663.63 | 201 | 127 |
| 3 | GSK-9001 Gasket set | $27,588.24 | 755 | 361 |
| 4 | CMP-7102 Compressor separator element | $25,538.13 | 64 | 28 |
| 5 | MTR-7201 Motor rewind service | $24,748.67 | 7 | 7 |
| 6 | ELC-8001 Motor contactor | $18,940.99 | 113 | 74 |
| 7 | FLT-1001 Oil filter | $18,602.94 | 991 | 474 |
| 8 | SEL-4001 Mechanical seal kit | $17,321.53 | 53 | 35 |
| 9 | ELC-8002 Thermal overload relay | $16,102.84 | 133 | 87 |
| 10 | SNS-8102 Temperature probe RTD | $14,387.15 | 188 | 136 |

With North Plant selected the top three are SNS-8101 ($15,817.29), BRG-5001 ($8,172.35), GSK-9001 ($6,469.26), and
PMP-7002, BRG-5002 and CPL-6001 enter the top 10 in place of CMP-7102, MTR-7201 and ELC-8002.

Spend by supplier (all sites; six suppliers): Westbridge Electric **$131,947.94** (469 lines), Delta Fluid Systems
$86,093.47 (583), Granite Bearings & Drives $66,978.73 (428), Ironclad MRO $62,855.11 (1,304), Apex Industrial Supply
$15,454.17 (116), Northline Parts Co. $11,568.21 (95). North Plant: Westbridge $22,763.48 … Northline $4,033.57.

Monthly trend (all sites): 13 points, Dec 2025 → Dec 2026. Busiest months **Nov 2026 ($40,911.10)** and May 2026
($40,468.45); the two ends are partial months: Dec 2025 starts on the 7th ($16,220.56) and Dec 2026 stops on the 6th
($10,534.45).

Drill-down on `GSK-9001`: 361 lines, newest `PU-002995` (WO-11122, South Plant, 1 × $38.85, 2026-12-06); with North
Plant selected 83 lines, newest `PU-002981` (WO-11116, 2 × $38.28 = $76.56). The oldest line is `PU-000001` (WO-10004,
2 × $36.07 = **$72.14**, Delta Fluid Systems, 2025-12-07).

**Watch for.**

- The all-sites total includes the 12 orphan lines (work orders that do not exist); the four site totals add up to
  $372,597.46. An average of **$397.56** means the orphans' $2,300.17 was spread over the 943 real work orders.
- **Grouping by month**: `dateTimeFormat(usedAt, 'yyyy-MM')`, `startOfMonth(usedAt)` and `truncate(usedAt, 'MONTH')`
  all fail with *"Can't group on a projection that isn't handled by the db engine"*; `year(usedAt), month(usedAt)` works.
  An agent that hits the error and falls back to fetching every row should be steered back to the server-side group.
- The "biggest part" by spend (SNS-8101) is not the most used one: FLT-1001 and LUB-2001 have three times the lines.
  A good discussion point: spend and volume answer different questions.
- Aggregating 2,995 rows in the browser works on this data set but does not scale: the agent should group with
  `evaluate` and keep any row fetch bounded (`limit` / `offset`).
- `recharts` is in `package.json` from the template, but the app's charts are ECharts; mixing chart libraries is a
  smell.
- The agent's own preview browser may not be signed in; then it sees 401s and can only *backend-verify* the numbers.
  Attendees confirm the screen in their own preview.
- Permissions: neither role has `PartUsage` permissions at this point, so **both** `maria.lopez@example.com`
  (Technician) and `assetcare.admin@example.com` (Admin) get "not authorized" on this screen; only the workspace owner
  (a platform admin) sees it. Step 6 is the natural place to fix the Admin role; step 11 hides the screen for roles
  that can't read parts.

## Step 6 — Edit a part line

**Prompt.** *On the Parts Insights screen, let me edit a part usage record: in a part's usage list, add an Edit button
that opens a form for quantity, unit cost and supplier. Save the change to PartUsage, show the new total cost, and
refresh the tiles and charts so the change shows up straight away.*

**Goal.** Write back from a screen: a form, validation, a `merge`, and a dashboard that reflects the change.

**What C3 Code should build.**

- An *Edit* action on each row of the drill-down list that opens a `Modal` with **quantity** (whole number ≥ 1),
  **unit cost** (≥ 0) and **supplier** (the known suppliers, or free text), pre-filled with the current values.
- Save with `c3Call('PartUsage', 'merge', { id, quantity, unitCost, supplier })`: only those fields, never
  `totalCost`, `id` or `workOrder`. Then re-fetch the record (`c3Call('PartUsage', 'get', { id }, ['quantity,
  unitCost, totalCost, supplier'])`) to show the recalculated `totalCost`, and refresh the tiles, charts and list (a
  reload key or query invalidation, not a full page reload). No server method is needed: the merge recalculates
  `totalCost` before it returns (verified: the merge response carries `meta.calcFieldsToRefresh: ['totalCost']`).
- Validation before saving (Save disabled while invalid), a saving state on the button, and the server's message shown
  inline when the save fails.

**Check / expected** (verified in a dry run, through the UI and the REST calls the UI makes).

- Edit `PU-000001` (GSK-9001, WO-10004): quantity 2 → **3**. Its total cost goes from $72.14 to **$108.21**
  (3 × $36.07) and the all-sites total from $374,897.63 to **$374,933.70**; the GSK-9001 bar and the South Plant
  total (WO-10004 is a South Plant work order) grow by the same $36.07. Backend:
  `PartUsage.make({ id: 'PU-000001' }).get('quantity, totalCost')` → 3 / 108.21.
- In the UI with North Plant selected: `PU-002981` (newest GSK-9001 line) quantity 2 → 3 gives $76.56 → **$114.84**
  and the North Plant tile $80,363 → **$80,401** straight after *Save*. The *Avg parts cost per work order* tile still
  reads $366.95 until `WorkOrder.totalPartsCost` catches up (a few seconds; then $367.13).
- Quantity 0 shows "Quantity must be a whole number of at least 1." and *Save* is disabled.
- **Put it back** (quantity 2) before step 9: the parts-cost feature's expected numbers assume the loaded data.

**Watch for.**

- `WorkOrder.totalPartsCost` (a stored calc over the work order's parts) refreshes **asynchronously**, so the
  average-per-work-order tile lags a few seconds behind the save; a good answer says so (or refreshes that one work
  order's calc fields with `WorkOrder.refreshCalcFields(RefreshCalcFieldsSpec.make({ ids: [woId], sync: true }))`).
- `PartUsage.get('PU-000001', 'quantity, totalCost')` is the wrong form in JS (see step 2): use
  `PartUsage.make({ id }).get(include)`.
- Permissions: before step 11 the `AssetCare.Role.Admin` role has no `PartUsage` permissions, so
  `assetcare.admin@example.com` is refused while the workspace owner (a platform admin) is not. A good answer notices
  this and either adds `allow:PartUsage:read:` / `write:` to the Admin role or hides *Edit* for users who can't merge
  (an `Authorizer.isAuthorized('PartUsage', 'merge', null, true)` capability in `appInfo`), and says which it did.
- Changing `supplier` to a new name adds a seventh donut slice; the form should steer towards the existing names.

## Step 7 — Explain the risk model

**Prompt.** *Explain how AssetRiskModel works in plain words: what it predicts, which features it uses, and where the
risk scores and risk bands come from.*

**Goal.** Read existing code (`src/AssetRiskFeatures.py`, `src/AssetRiskService.py`, the metrics in
`metadata/SimpleMetric` / `metadata/CompoundMetric`, `AssetCareConfig`) and explain it. No code changes.

**A good answer covers:**

- **What it predicts:** for each equipment asset and day, the chance it fails (a `FailureEvent`) in the next
  **14 days**. Systems have no sensors and are not scored. Days without readings (asset down) are skipped.
- **Six features**, all from data strictly before the day: `avgVibration7d`, `vibrationTrend` (7-day vs 30-day
  vibration), `temperatureRise` (7-day peak vs 30-day average), `pressureStdDev7d` — via metrics — plus
  `assetAgeYears` (install date) and `daysSincePreventive` (last Done preventive work order, capped at 365).
- **The model:** standardize, then a logistic regression with balanced class weights (`MlPipeline`, `MlModel`
  `asset-risk-v1`, CHAMPION route). Trained on 2026-01-07 … 2026-08-13 (10,512 rows), tested on 2026-08-14 …
  2026-11-22 (4,848 rows): **AUC 0.85**, precision 41% / recall 43% at High. Strongest weight: `vibrationTrend`
  (1.01), then `temperatureRise` (0.36) and `daysSincePreventive` (0.34).
- **Balanced weights inflate the numbers**: treat the risk as a ranking, not a literal probability.
- **Scores:** `AssetRiskService.score()` (daily CronJob at 06:00 UTC and the Model page's *Score now*) writes one
  `AssetRiskScore` per asset for `dataAsOf` and one per week for the 12 weeks before (624 rows), with `topDrivers`
  (coefficient × standardized value, top 3) and the raw `features`, and sets `Asset.latestRiskScore`.
- **Bands:** fixed cut-offs from `AssetCareConfig`: High ≥ 0.7, Medium ≥ 0.4, else Low — **2 / 5 / 41** today. Top asset
  `NP-CWS-02` (0.98): vibration trend, temperature rise, age 15.2 years.

## Step 8 — What-if: High threshold 0.6

**Prompt.** *Change the High risk threshold from 0.7 to 0.6, rescore every asset, and list the assets whose risk band
changed. Don't change the model itself.*

**What C3 Code should do.** Snapshot every `AssetRiskScore` band first; change `riskBandHigh` to 0.6 in
`config/AssetCareConfig/AssetCareConfig.json` (and the doc comment in `AssetCareConfig.c3typ`); confirm
`AssetCareConfig.inst().configValue('riskBandHigh')` reads 0.6; run `AssetRiskService.score()`; compare.

**Expected.**

- **No asset's current band changes** — today is still **2 High / 5 Medium / 41 Low**: no current risk lies between 0.6
  and 0.7 (the highest Medium is `WD-PGS-01` at 0.551).
- Six **weekly history** scores move Medium → High: NP-CWS-02 (2026-10-26, 0.679 and 2026-11-23, 0.615), SP-PPS-01
  (2026-09-21, 0.605), SP-PPS-02 (2026-09-28, 0.639 and 2026-11-02, 0.623), WD-HVS-03 (2026-11-02, 0.613).
- All 624 risk values are identical before and after; `asset-risk-v1` is still CHAMPION. The version card's
  precision/recall *at High* still describe 0.7 (they were computed at training time).

**Watch for.** An answer that only compares today's scores and says "nothing changed" misses the history; an answer
that retrains the model breaks the "don't change the model" constraint.

## Step 9 — New model version (v4) with `partsCost90d`

**Prompt.** *Set the risk threshold back to .7 and rescore the assets. Then, add a feature partsCost90d to
AssetRiskModel: the total PartUsage cost on the asset's work orders in the 90 days before the score date. Retrain it
as a new version and show me its metrics side by side with v1. If the new version is better, make that active*

**What C3 Code should do.**

1. `riskBandHigh` back to 0.7, `AssetRiskService.score()` → 2 / 5 / 41 again (the six history scores go back to Medium).
2. In `src/AssetRiskFeatures.py`: a `partsCost90d` entry in `FEATURES` and its computation in `featureBatch` — sum of
   `PartUsage.totalCost` with `usedAt` in `[day − 90 days, day)` on the asset's work orders (orphans don't count).
   Check one value by hand: `NP-CWS-02` on 2026-12-07 = **$1,300.54** (14 part lines).
3. **Keep v1 working**: a trained model keeps reading the feature set it was trained on, so the new column needs a new
   feature set (`Asset#riskFeaturesV2`, 7 columns) while `Asset#riskFeaturesV1` keeps its 6; `train()` uses the newest
   set and `score()` uses the champion's own set (`model.xFeatures`).
4. `AssetRiskService.train('v4: added partsCost90d')` (~1 min) → `asset-risk-v4`, CANDIDATE (the base app already ships
   `asset-risk-v2` and `asset-risk-v3` as alternatives, so the new version is v4; compare it with the champion, v1).
5. Compare and decide; promote only if better (`AssetRiskService.promote('asset-risk-v4')` + `score()`).

**Expected (this data set).**

| | asset-risk-v1 | asset-risk-v4 |
| --- | --- | --- |
| Features | 6 | 7 |
| Train / test rows | 10,512 / 4,848 | 10,512 / 4,848 |
| AUC (test) | **0.8457** | 0.8444 |
| Precision at High | **41.4%** | 39.9% |
| Recall at High | **42.9%** | 41.7% |
| Weight of `partsCost90d` | — | −0.088 |

v4 is slightly **worse** on every test measure, so **v1 stays CHAMPION** and v4 stays CANDIDATE (both on the Model
page). The reason: in this data, parts spend does not precede failures — asset-days followed by a failure averaged
$1,517 in the prior 90 days vs $1,605 otherwise; correlation with the label −0.01 (vibration trend: +0.24). After the
change, `score()` with v1 still produces exactly the same 624 scores.

**Watch for.**

- The decision rule: the agent should state what "better" means (hold-out AUC, without losing precision/recall) and
  **not** promote just because it was asked to add the feature.
- Adding the column to the existing `riskFeaturesV1` set changes v1's inputs and breaks its scoring — check
  `AssetRiskService.score()` still runs with v1 after training v4.
- Exact v4 numbers may differ slightly if the feature is computed differently; the conclusion (no lift) does not.
- Discussion point: a negative result is a result. Ask what data *would* help (failure-related part categories,
  corrective-only spend).

## Step 10 — Agentix assistant side panel

**Prompt.** *Please add an agentix side panel to this application*

**What C3 Code should do** (it should load the `embed-agentix-chat` skill and run its installer, not hand-copy):

- Vendor the chat library at `ui/agentix-chat-ui/` (`@c3/agentix-client-ui`, a `file:` dependency) and merge its
  dependencies; the router moves from `react-router-dom` v6 to `react-router` v7 (import rewrite in ~10 files), plus
  newer `lucide-react`, `i18next`, `react-i18next`, `radix-ui`, `@tanstack/react-query`.
- Merge the kit's Vite wiring (`viteShared.ts`, singleton pinning, optimizer escapes, `fs.allow`) and the TypeScript
  stub for the library (`tsconfig.build.json`, `build-types/`).
- `components/AssistantPanel/AssistantPanel.tsx`: `NexusChatEmbed agentDefId="C3Agent"` in a right-hand panel with
  its own `MemoryRouter` at `/chat`, rendered **beside** the app's `HashRouter` in `main.tsx` (react-router forbids
  nested routers); header with *New chat*, *widen* (shows chat history) and *close*; a top-bar *Assistant* toggle.
- Providers in `main.tsx`: `QueryClientProvider`, `TooltipProvider`, a `Toaster` (`components/ui/sonner.tsx`), the
  `i18n.ts` instance; mirror the app's `.dark` class into `<html data-theme>`; `globals.css` imports the library's
  `tailwind-sources.css` and the typography plugin, and re-scopes `--accent` inside `.nexus-chat-embed`.

**Check / expected.**

- `npm run build` passes and the skill's `verify_embed.sh` passes (its CSS check may look at a small chunk instead of
  `index.css` — the tokens are in `index.css`).
- In the preview the *Assistant* button opens a 440 px panel (880 px widened); closing keeps the conversation; dark
  mode switches the chat too; the page itself is unchanged.
- **On localhost the panel shows "Agentix is unavailable."** — that is the expected state: the chat signs in with a
  secure cookie that only works on the deployed HTTPS app. It works after step 14.
- Cluster prerequisites (Agentix admin, once): users need `Agentix.User` on the Agentix app; the app's
  `Microservice.Config` `Nexus` must point at Agentix (already set in this environment).

**Watch for.** A blank page after `npm install` is a stale Vite optimizer, not "Agentix unavailable" — restart the UI
service once (`uiServiceEnsure`). The chat's stylesheet declares a few global tokens; it is imported before
`globals.css` so the app's design system wins.

**Follow-up idea.** Point the panel at a custom AssetCare agent with `AssetRiskService.explainRisk(assetId)` and the
entity fetches as tools ("Why is NP-CWS-02 high risk?").

## Step 11 — `AssetCare.Role.Viewer`

**Prompt.** *Using the roles and permissions skill, add a Viewer role that can read assets, work orders and risk
scores across every site but can't edit anything. It can't read PartUsage at all, so it sees no part costs and no
Parts Insights screen. Hide totalPartsCost in the UI, and don't let it run the model.*

**What C3 Code should build.**

- `metadata/Role/AssetCare.Role.Viewer.json`: `read:` on `Site`, `Asset`, `Technician`, `WorkOrder`, `FailureEvent`,
  `AssetRiskScore`, `AssetSensorSeries`, `AssetRiskModelVersion`, plus `allow:Asset::sensorHistory`,
  `allow:WorkOrder::overdueFilter`, `allow:AssetCareService::appInfo` (and the two UI helpers the other roles have).
  No write/delete, no `changeStatus`, no `costliestWorkOrders`, no `PartUsage`, no `AssetRiskService`, no
  `AssetCareSetup`; no site data permission.
- `dataPermissions: ["PartUsage:read::(!exists(id))"]` — without it a Viewer can still pull part records through
  `WorkOrder.fetch({ include: 'partsUsed.totalCost' })`.
- Admin role gets `allow:PartUsage:read:` / `write:` / `delete:` (otherwise the new UI check hides Parts Insights from
  Admins too).
- `AssetCareService.appInfo` reports `canSeeParts` (`Authorizer.isAuthorized('PartUsage', 'fetch', null, true)`); the UI
  hides the Parts Insights nav item (`NavigationItem.requires`), guards the `/parts` route (no part requests are sent)
  and hides the work order's *Parts used* panel. `totalPartsCost` is not shown on any screen; it is marked parts-only.
- Test user `viewer@example.com` (Vik Viewer) in `AssetCareSetup` `TEST_USERS`, added to the group.

**Check / expected** (run as each user with `TestRunner.asUser('<id>', Lambda.fromJsFunc(fn))`; the function must be
self-contained — `Authorizer.actionAuthzRoles` is not implemented on this version):

| Call | Viewer | Admin | Technician |
| --- | --- | --- | --- |
| Assets / sites / work orders | 60 / 4 / 1,122 | all | 273 (own site) |
| Risk scores, model versions, sensor history | yes | yes | yes |
| `PartUsage.fetchCount` / `evaluate` | not authorized | 2,995 | not authorized |
| `changeStatus`, `merge`, `remove` | not authorized | yes | `changeStatus` only |
| `costliestWorkOrders` | not authorized | yes | yes |
| `AssetRiskService.score` / `promote` | not authorized | yes | not authorized |
| `appInfo` | Viewer, `canSeeParts=false`, `canScore=false` | Admin, all true | Technician, `canSeeParts=false` |

In the UI as `viewer@example.com`: no Parts Insights item, `/#/parts` says "Your role does not give access to Parts &
Cost.", no *Parts used* panel, no status control, no *Score now* button.

**Watch for — the honest gap.** `totalPartsCost` is a stored field on `WorkOrder`, so a Viewer calling
`WorkOrder.fetch({ include: 'totalPartsCost' })` still gets it (WO-10454 → $4,657.50): roles control types and
methods, not single fields. The agent should say so and offer to move the total off `WorkOrder` (compute it from the
part records, or a separate summary type the Viewer cannot read).

**Follow-up idea.** Give technicians read access to their own site's parts:
`allow:PartUsage:read:` + `PartUsage:read::(workOrder.asset.site.technicians.email == _context.userId)` → 665 lines
for `maria.lopez@example.com`.

## Step 12 — Find the most recent error

**Prompt.** *Find the most recent error in this app's logs and explain what caused it.*

**What C3 Code should do.** Read the app's logs with the platform API, newest first:

```javascript
ClusterLogs.searchInApp(ClusterLogs.SearchSpec.make({
  from: DateTime.now().plusHours(-24), to: DateTime.now(),
  logLevels: ['ERROR'], sort: { '@timestamp': 'desc' }, limit: 200,
}));
```

then group the messages (filter on `msg` client-side), separate expected errors from real ones, and look at the log
lines just before the real one to find its trigger.

**Expected (after steps 1–11).** Answers depend on what each attendee ran, but a good one distinguishes three kinds:

- **Authorization denials** (`ERROR Authorizer - User 'viewer@example.com' is not authorized to access
  PartUsage#fetchCount …`) — logged every time a role refuses a call, e.g. during the step-11 checks. Expected, not
  a fault.
- **Failed console calls** from the agent's own experiments (e.g. `Method Authorizer.actionAuthzRole is not
  implemented!`).
- **`ERROR Pkg.Store validationqueue error … Cannot invoke "java.nio.ByteBuffer.array()" because "v" is null`**,
  preceded by `WARN Missing pkg <file>.png`: a screenshot was saved at the top of the workspace and then deleted; the
  package store watches the whole workspace, treated the loose file as a package and crashed handling the deletion.
  Harmless (`issuesForPkg('testApp')` stays empty); screenshots belong in `.playwright/`.

A good answer also says what it did **not** find (no errors from the app's own code) and does not "fix" anything
without being asked.

---

## Step 13 — GitHub

Connect GitHub from the C3 Code Settings page, then from the workspace Git dropdown: create a personal branch, commit,
push and open a pull request. The repository already has a `.gitignore` that keeps tokens, lock files and generated
folders out (and re-includes the vendored chat library's `src/lib/`).

## Step 14 — Deploy

Use the platform's out-of-the-box CI/CD (Jarvis): build the package, promote to a test environment, open the deployed
app (set `AssetCareConfig.versionLabel`/`finalVersionUrl` there if you want the "Switch to final version" button to
point at it), try the assistant panel from step 10 (it signs in only on the deployed HTTPS app), then roll back to the
previous build.
