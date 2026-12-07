# Step 2: Load part_usage from Databricks

Goal: connect to an external SQL source, then load a table through a source type and a transform, the same way WorkOrder is loaded in this app. Load `c3-data-ingestion` (and its `datafusion` reference for Databricks) before writing anything.

Model the work on the existing WorkOrder load: `src/source/SourceWorkOrder.c3typ`, `metadata/Transform/SourceWorkOrder-WorkOrder.js` and `metadata/FileSourceCollection/WorkOrdersFeed.json`. The differences are the source system (SQL, not file) and the source type (an external type that mirrors the Databricks table).

## 1. Connection (the person does this, you do not)

Tell the person to do one of these and to enter the token themselves. **Do not run credential code, do not ask for the token in chat, do not put it in any file.**

- **Data Connector Wizard (recommended):** in C3 Code open **New Tab > Data > Data Connector Wizard** (Data Fusion), add a Databricks source with host `dbc-08a91562-33f0.cloud.databricks.com`, port 443, HTTP path `/sql/1.0/warehouses/f3e5e1160fe06e4c`, catalog `workspace`, schema `assetcare_training`, user `token`, and the token as the password. Test it there. The wizard writes `metadata/SqlSourceSystem/<name>.json` with no credentials (they stay in the platform's secret store).
- **Console alternative:** give them this snippet. They run it in the console and replace `<TOKEN>` themselves.

```js
SqlSourceSystem.make({name: 'PartsUsage'}).upsert().setCredentials(
  JdbcCredentials.fromServerEndpoint(
    'dbc-08a91562-33f0.cloud.databricks.com', 443, DatastoreType.DATABRICKS,
    'workspace', 'assetcare_training', 'token', '<TOKEN>')
    .withField('properties', {httpPath: '/sql/1.0/warehouses/f3e5e1160fe06e4c'}), false)
```

The source system name used below is `PartsUsage`. Wait until the person says the connection works. If it fails, show the real error and offer the fallback below.

## 2. Source type, collection, transform (fixed names)

**Why an "external type":** on this platform version (8.12) the source of a SQL pipeline is an `entity type ... mixes External, NoSystemCols, Source`, a read-only mirror of the Databricks table (`fetch()` runs in Databricks, nothing is stored). The C3-managed `PartUsage` is the target, and a transform connects the two.

- `src/source/SourcePartUsage.c3typ`: `entity type SourcePartUsage mixes External, NoSystemCols, Source schema name 'workspace.assetcare_training.part_usage'`.
  - The schema name must be **catalog-qualified**. Unity Catalog rejects `assetcare_training.part_usage` with a Hive-metastore error.
  - One field per column, mapped with `schema name`. Bind the entity's own `id` to the key column: `id: string schema name 'PART_USAGE_ID'` (the platform always needs a key column, and this avoids a phantom `ID` column).
  - `QTY` and `USED_ON` are `string`; `UPDATED_AT` is `datetime no tz`.
  - Check the connection first with `SourcePartUsage.fetch({limit: 5})`. The table has 3,000 rows.
- `metadata/SqlSourceCollection/partUsage.json`:
  `{ "name": "partUsage", "sourceSystem": {"name": "PartsUsage"}, "source": "SourcePartUsage", "declaredSchemaName": "workspace.assetcare_training.part_usage", "cdcOrder": "updatedAt, id", "fullSync": true }`
  - On 8.12, `process()` needs a `cdcOrder` (the watermark columns) even for a full load, and `fullSync: true` makes every run re-read the whole table. No staging collection is needed (direct stream).
  - `fullSync` and `cdcOrder` are fields of the collection itself, not of its `config()`.
- `metadata/Transform/SourcePartUsage-PartUsage.js`: copy `SourceWorkOrder-WorkOrder.js` and map, with every mapping commented in plain words:
  - `id: id`
  - `workOrder: { id: woNumber }`
  - `quantity: number(qty)`
  - `unitCost: unitCostUsd`
  - `usedAt: dateTime(usedOn, 'MM/dd/yyyy')`
  - `supplier: supplierName`, `partNumber: partNo`, `description: partDesc`
  - Do **not** map `totalCost`. It is a stored calc field.

Preview before loading: `SourcePartUsage.transformSource(SourcePartUsage.fetch({limit: 3}).objs, SourceTransformSpec.make({doNotThrowError: true})).objs`.

## 3. Load

1. `SqlSourceCollection.forName('partUsage').process(DataIntegSpec.make({ process: true, synchronous: true }))` (about 10 seconds).
2. Refresh the stored calcs so the numbers are available immediately: `PartUsage.refreshCalcFields(RefreshCalcFieldsSpec.make({filter: 'true', sync: true}))`, then the same on `WorkOrder` for `totalPartsCost`.

## 4. Duplicates and orphans

- PART_USAGE_ID is the id, so a repeated id updates the record. The row with the **newer UPDATED_AT must win**. Check one of them (PU-000544) against the Databricks rows.
- 12 part usages point to work orders that don't exist. Load them anyway; do not drop or "fix" them. Count them with `PartUsage.fetchCount({ filter: '!exists(workOrder.asset)' })`.

## Fallback (only if the connection fails)

Load `resource/fallback/part_usage.csv`, if the package has it, through the **same** `SourcePartUsage` mapping and transform (a file collection pointing at that CSV). If the package has no fallback file, say so and ask the person to get one. Say clearly that you used the fallback and why. The numbers must be identical.

## Checks (show actual vs expected)

| Check | Expected |
|---|---|
| Rows in the Databricks table | 3,000 |
| PartUsage records after load | **2,995** (PU-000544, PU-002380, PU-002608, PU-002661, PU-002830 appear twice) |
| `SqlSourceCollection.forName('partUsage').cdcCheckpoint().value` | `{ updatedAt: 2026-12-06T23:55, id: 'PU-002995' }` |
| PartUsage pointing to a WorkOrder that doesn't exist | **12** (WO-11822 to WO-12229) |
| Total cost, `PartUsage.evaluate({projection: 'sum(totalCost)'})` | **$374,897.63** |
| Total cost over work orders that exist | **$372,597.46** (the $2,300.17 gap is the orphans) |
| Total cost by site | South Plant $106,988.53, East Terminal $97,912.91, West Depot $87,333.51, North Plant $80,362.51 |
| `WorkOrder.costliestWorkOrders(5)` | WO-10454 $4,657.50, WO-11037 $4,557.41, WO-10455 $4,142.60, WO-11121 $3,793.66, WO-10369 $3,674.55 |
| As maria.lopez@example.com: `PartUsage.fetchCount()` | 665 (North Plant only) |

Running the load a second time must not change any of these (2,995 records, same totals).

## Reference files (filled in by the final build)

- Tag: `step-2-databricks`
- Files: (the final build writes the exact paths here)
