# Step 0: Days since last maintenance column (warm-up)

Goal: get a first small change through the whole loop (type, UI, check, commit).

## Definition (fixed)

"Last maintenance" for an asset is its most recent **Done** work order of any type, using `closedAt`. Days since last maintenance is whole days from that `closedAt` to `AssetCareConfig.dataAsOf`. An asset with no Done work order shows "—", not 0.

Never use the browser clock. The number must be the same whenever someone runs the training.

## What to build

1. On `Asset` (`src/Asset.c3typ`), add the last maintenance date: a non-stored calc field on `Asset`, or a small member method, that returns the latest `closedAt` among the asset's `workOrders` with `status == 'Done'`. Follow `c3-calc-fields`. Add the doc comment.
2. In `ui/react/src/pages/Assets/AssetsPage.tsx`, add a column **Days since last maintenance**, computed in the UI as whole days between that date and `dataAsOf` (from `useAppInfo()`). Make it sortable if the grid allows it.
3. Request the new field in the Assets list fetch `include`. Don't loop over assets and fetch work orders one by one.

## Checks

- The Assets list shows the column for all 60 assets.
- **NP-CWS-02 shows 6 days** (its last Done work order, WO-11108, closed 2026-11-30). Systems show "—".
- Pick one more asset, fetch its Done work orders yourself, and show that the column matches the latest `closedAt`.
- Counts are unchanged: 60 assets, 1,122 work orders.

## Reference files (filled in by the final build)

- Tag: `step-0-warmup`
- Files: (the final build writes the exact paths here)
