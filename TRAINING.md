# AssetCare training — the steps

Each step is a few prompts to C3 Code (or a few edits). For every step: the goal, the files and types that change,
how to check it worked, and the expected answer. Do them in order; each builds on the previous one.

## Base counts (what a fresh copy must show)

Run `AssetCareSetup.status()` once `AssetCareSetup.run()` has finished (README → Running it):

| Record | Count |
| --- | --- |
| Site | 4 — North Plant (`NP`), South Plant (`SP`), East Terminal (`ET`), West Depot (`WD`) |
| Asset | 60 — 12 systems + 48 pieces of equipment |
| Technician | 16 (4 per site); `maria.lopez@example.com` is a North Plant Mechanical technician |
| WorkOrder | 1,122 — North Plant 273, South Plant 287, East Terminal 273, West Depot 289 |
| FailureEvent | 30 (8 in the 90 days before `dataAsOf`) |
| AssetSensorSeries / AssetSensorReading | 48 series / 69,774 readings (every 6 hours, none while an asset is down) |
| AssetRiskScore | 624 (48 assets × 13 weekly dates), 48 with `scoreDate == dataAsOf` |
| Model | `asset-risk-v1`, CHAMPION, AUC ≈ 0.85 (hold-out) |

Open work orders: **30** (`Open` or `In Progress`), of which **18 overdue**. `WD-PPS-04` is `Down`, `SP-PPS-03` is in
`Maintenance`. Risk bands as of `dataAsOf`: 2 High (`NP-CWS-02`, `WD-PPS-04`), 5 Medium, 41 Low.

"Today" is `AssetCareConfig.dataAsOf` = 2026-12-07T00:00Z everywhere.

**Starting over.** Reset the code to the base from the Git menu, then press the restart icon at the bottom of the left
navigation (README → Restarting the app). The counts above come back.

---

## Step 0 — Warm-up: "Days since last maintenance" column

**Goal.** Add a *Days since last maintenance* column to the Assets list.

**Changes.** `ui/react/src/pages/Assets/AssetsPage.tsx` (new column) and, for a clean solution, a non-stored calc field
on `Asset` or a small method that returns the days between `dataAsOf` and the asset's latest `Done` work order
(`workOrders` with `status == 'Done'`, max `closedAt`).

**Check.** `NP-CWS-02` shows **6** days (its last Done work order, `WO-11108`, closed 2026-11-30); systems show "—".

## Step 1 — New type `PartUsage`

**Goal.** Model part consumption on work orders.

**Changes:**

- `src/PartUsage.c3typ`: `entity type PartUsage` with `workOrder: WorkOrder`, `partNumber`, `description`,
  `quantity: int`, `unitCost: double`, `totalCost: double stored calc quantity * unitCost`, `supplier`,
  `usedAt: datetime`. The id is `PART_USAGE_ID` from the source. Write the calc expression **without quotes** —
  `stored calc 'quantity * unitCost'` is a string literal and stays null.
- `src/WorkOrder.c3typ`: `partsUsed: [PartUsage](workOrder)` and
  `totalPartsCost: double stored calc sum(partsUsed.totalCost)` (stored, so it can be sorted and filtered on).
- `src/WorkOrder.c3typ` + `WorkOrder.js`: `costliestWorkOrders(limit: int): [WorkOrder] js-server` — a fetch with
  `filter: 'exists(totalPartsCost)'` and `order: 'descending(totalPartsCost)'` (nulls sort first otherwise).
- Roles: `allow:PartUsage:read:` (+ `write:`/`delete:` for Admin) and `allow:WorkOrder::costliestWorkOrders`;
  Technician data permission `PartUsage:read::(workOrder.asset.site.technicians.email == _context.userId)`.

**Check.** Create two `PartUsage` records on `WO-10001` (it has no parts in the real data), run
`WorkOrder.refreshCalcFields(RefreshCalcFieldsSpec.make({ ids: ['WO-10001'], sync: true }))` and confirm
`WorkOrder.get('WO-10001', 'totalPartsCost')` equals the sum of quantity × unitCost; then remove them. Work orders are
still 1,122 (North Plant 273, South Plant 287, East Terminal 273, West Depot 289).

## Step 2 — Load `part_usage` from Databricks

**Goal.** Connect to Databricks and load the `part_usage` table into `PartUsage` through the data-integration framework.

**Connection.** In C3 Code open a **New Tab → Data → Data Connector Wizard** (Data Fusion) and add a Databricks source:
host `dbc-08a91562-33f0.cloud.databricks.com`, port 443, HTTP path `/sql/1.0/warehouses/f3e5e1160fe06e4c`, catalog
`workspace`, schema `assetcare_training`, user `token`, your personal access token as the password. Test it there. The
wizard writes `metadata/SqlSourceSystem/<name>.json` (no credentials — those stay in the platform's secret store) and
can also create the `SqlSourceCollection` for the `part_usage` table. (Console alternative, run by you with the token in
place of the placeholder — never in code or chat:
`SqlSourceSystem.make({name:'PartsUsage'}).upsert().setCredentials(JdbcCredentials.fromServerEndpoint('dbc-08a91562-33f0.cloud.databricks.com', 443, DatastoreType.DATABRICKS, 'workspace', 'assetcare_training', 'token', '<TOKEN>').withField('properties', {httpPath: '/sql/1.0/warehouses/f3e5e1160fe06e4c'}), false)`.)

**Why the source is an "external type".** On this platform version (8.12) the *source* of a SQL pipeline is an
`entity type … mixes External, NoSystemCols, Source`: a read-only mirror of the Databricks table (`fetch()` runs in
Databricks, nothing is stored). The C3-managed `PartUsage` entity is the *target*; a Transform connects the two — the
same three pieces as `SourceWorkOrder → SourceWorkOrder-WorkOrder.js → WorkOrder`.

**Changes:**

- `src/source/SourcePartUsage.c3typ` — `entity type SourcePartUsage mixes External, NoSystemCols, Source schema name
  'workspace.assetcare_training.part_usage'` (**catalog-qualified**: Unity Catalog rejects `assetcare_training.part_usage`
  with a Hive-metastore error). One field per column mapped by `schema name`; bind the entity's own `id` to the key
  column: `id: string schema name 'PART_USAGE_ID'` (the platform always needs a key column, and this avoids a phantom
  `ID` column). `QTY` and `USED_ON` are `string`, `UPDATED_AT` is `datetime no tz`.
  `SourcePartUsage.fetch({limit: 5})` reads the table live — use it to check the connection first (3,000 rows).
- `metadata/SqlSourceCollection/partUsage.json` — `{ "name": "partUsage", "sourceSystem": {"name": "PartsUsage"},
  "source": "SourcePartUsage", "declaredSchemaName": "workspace.assetcare_training.part_usage",
  "cdcOrder": "updatedAt, id", "fullSync": true }`. On 8.12 `process()` insists on a `cdcOrder` (the watermark
  columns) even for a full load, and `fullSync: true` makes every run re-read the whole table. No staging collection is
  needed (direct stream). `fullSync`/`cdcOrder` are fields of the collection itself, not of its `config()`.
- `metadata/Transform/SourcePartUsage-PartUsage.js` — copy `SourceWorkOrder-WorkOrder.js` and map `id: id`,
  `workOrder: { id: woNumber }`, `quantity: number(qty)`, `unitCost: unitCostUsd`, `usedAt: dateTime(usedOn, 'MM/dd/yyyy')`,
  `supplier: supplierName`, `partNumber: partNo`, `description: partDesc`. `totalCost` is the stored calc field, so it is
  not mapped.
- Preview before loading: `SourcePartUsage.transformSource(SourcePartUsage.fetch({limit: 3}).objs,
  SourceTransformSpec.make({doNotThrowError: true})).objs`.
- Load: `SqlSourceCollection.forName('partUsage').process(DataIntegSpec.make({ process: true, synchronous: true }))`
  (about 10 s). Then `PartUsage.refreshCalcFields(RefreshCalcFieldsSpec.make({filter: 'true', sync: true}))` and the
  same on `WorkOrder` for `totalPartsCost` (stored calcs of rows written by the pipeline refresh asynchronously; the
  explicit refresh makes the numbers available immediately).

**Check / expected.**

- 3,000 rows load as **2,995** records: `PU-000544`, `PU-002380`, `PU-002608`, `PU-002661`, `PU-002830` appear twice in
  the source and upsert onto the same id. `SqlSourceCollection.forName('partUsage').cdcCheckpoint().value` is
  `{ updatedAt: 2026-12-06T23:55, id: 'PU-002995' }`.
- **12** records point to work orders that do not exist (`WO-11822` … `WO-12229`; this app's work orders stop at
  `WO-11122`): `PartUsage.fetchCount({ filter: '!exists(workOrder.asset)' })` → 12.
- Total cost **$374,897.63** (`PartUsage.evaluate({projection: 'sum(totalCost)'})`); over work orders that exist
  **$372,597.46**; the **$2,300.17** gap is the orphans. By site: South Plant $106,988.53, East Terminal $97,912.91,
  West Depot $87,333.51, North Plant $80,362.51 (the split differs from the original data set because the base work
  orders are synthetic; the totals and the orphans do not).
- `WorkOrder.costliestWorkOrders(5)` starts with **WO-10454 ($4,657.50)**, then WO-11037 ($4,557.41).
- As `maria.lopez@example.com`: `PartUsage.fetchCount()` → 665 (North Plant only).

## Step 3 — UI: a new screen, then an edit to it

**Goal.** Two changes on the same page. First a net new **Parts & Cost** screen built from the `PartUsage` data loaded in
step 2; then an edit to that same screen.

**Part A — new screen.** A table of `PartUsage` (part number, description, work order, quantity, total cost, supplier,
used on), filters for **site** and **supplier**, and a **Total cost** tile that follows the filters. Add it to the
navigation.

**Changes.** `ui/react/src/pages/Parts/PartsPage.tsx`, a route and nav item (`App.tsx`, `config/navigation.ts`), and
`partUsage` fetch helpers in `api/assetCareApi.ts`. Everything reads `PartUsage` directly so the Technician role's data
permission keeps filtering. The 12 orphan records (no work order, so no site) show while no site is chosen and drop out as
soon as one is.

**Check.** No filters: 2,995 rows and a total of **$374,897.63**. Supplier *Westbridge Electric*: **$131,947.94**. Site
*South Plant*: $106,988.53; *North Plant*: $80,362.51. As `maria.lopez@example.com` only North Plant (665 rows).

**Part B — edit the same screen.** Add a bar chart of the **top 10 parts by total cost** (by part number, description
shown) to the Parts & Cost page. It follows the filters, so choosing a site or supplier changes the chart and the total
tile together. Only `PartsPage.tsx` (and its fetch helper) change.

**Check.** No filters: bar 1 is **SNS-8101 Vibration sensor ($64,297.34)**, bar 2 BRG-5001 ($29,663.63), bar 10
SNS-8102 ($14,387.15). With supplier *Westbridge Electric* selected the chart and the tile both change; clearing the
filters brings the first values back.

The work order page's "Parts used" placeholder and the Dashboard are not part of this step.

## Step 4 — Model v2 with `partsCost90d`

**Goal.** Add the parts cost booked on the asset's work orders in the 90 days before each row's day, retrain as
`asset-risk-v2`, compare, promote, rescore.

**Changes.** `src/AssetRiskFeatures.py` only: add `{"name": "partsCost90d", "metric": None, "label": "..."}` to `FEATURES`
and compute the column in `featureBatch` (fetch `PartUsage` for the assets, group by asset/day, rolling 90-day sum,
merge on subject/timestamp). Then in the console:

```js
AssetRiskService.train('v2: added partsCost90d');   // ~1 min, returns the asset-risk-v2 card (route CANDIDATE)
AssetRiskService.promote('asset-risk-v2');           // v2 CHAMPION, v1 RETIRED
AssetRiskService.score();                            // rescore with v2
```

**Check.** The Model page lists both versions; v2's AUC rises from about 0.85 to about 0.89 and a few assets move up a
band. v1 stays registered (`AssetRiskModelVersion`, `MlModel asset-risk-v1`) for comparison.

## Step 5 — In-app assistant

**Goal.** An Agentix assistant inside the app that answers questions about assets, work orders, parts cost and risk,
using the risk scores as a tool.

**Changes.** Add the Agentix dependency, create the agent and attach `AssetRiskService.explainRisk(assetId)` (already
tool-shaped: one sentence with band, probability, drivers and model version) plus `AssetRiskScore` /
`WorkOrder` / `PartUsage` fetches as tools; embed the chat (the `embed-agentix-chat` skill) as a side panel in the UI.

**Check.** "Why is NP-CWS-02 high risk?" answers with its drivers; "parts cost at North Plant last quarter" returns the
same figure as the Parts & Cost screen.

## Step 6 — `AssetCare.Role.Viewer`

**Goal.** A read-only role across all sites with **no** access to `PartUsage` (no part costs, no Parts & Cost screen) and
no access to `AssetRiskService`.

**Changes.** `metadata/Role/AssetCare.Role.Viewer.json` with `read:` on `Site`, `Asset`, `Technician`, `WorkOrder`,
`FailureEvent`, `AssetRiskScore`, `AssetSensorSeries`, `AssetRiskModelVersion`, `allow:Asset::sensorHistory`,
`allow:AssetCareService::appInfo`; no `PartUsage`, no `changeStatus`. `AssetCareService.appInfo` gets a
`canSeeParts` capability (`Authorizer.isAuthorized('PartUsage', 'fetch', null, true)`) and the UI hides the Parts & Cost
nav item and the `totalPartsCost` column (wherever the UI shows it) when it is false. Create a test user with
`TestIdp.createUser('viewer@example.com', 'Vik', 'Viewer', 'viewer@example.com')` and add it to the group.

**Check.** As the viewer: all 60 assets visible, status control hidden, `PartUsage.fetch` → authorization error,
`AssetRiskService.score` → authorization error.

## Step 7 — GitHub

Connect GitHub from the C3 Code Settings page, then from the workspace Git dropdown: create a personal branch, commit,
push and open a pull request. The repository already has a `.gitignore` that keeps tokens, lock files and generated
folders out.

## Step 8 — Deploy

Use the platform's out-of-the-box CI/CD (Jarvis): build the package, promote to a test environment, open the deployed
app (set `AssetCareConfig.versionLabel`/`finalVersionUrl` there if you want the "Switch to final version" button to
point at it), then roll back to the previous build.
