# Step 4: Change the model (add a feature, retrain as v2)

Goal: edit a real running model. Load `c3-machine-learning` first, then read how `asset-risk-v1` is built before changing anything: `src/AssetRiskFeatures.py` (the `FEATURES` list and `featureBatch`), the lambda feature sets `Asset#riskFeaturesV1` and `Asset#riskLabelV1`, `src/AssetRiskService.py` (train, promote, score), and the Model page. The person may ask you to explain it first. Do that, from the code, before editing.

## The new feature (fixed)

- Name: **`partsCost90d`**
- Definition: for an asset on day D, the total `PartUsage.totalCost` on that asset's work orders where `usedAt >= D - 90 days` and `usedAt < D`. Use the part's own `usedAt`, not the work order dates. Parts on work orders that don't exist (orphans) don't count, since they have no asset. No parts means 0.
- It is added in **one** place, `src/AssetRiskFeatures.py`: one entry in `FEATURES` (for example `{"name": "partsCost90d", "metric": None, "label": "..."}`, in the same style as the others) plus the column in `featureBatch` (fetch PartUsage for the assets, group by asset and day, rolling 90-day sum, merge on subject and timestamp). Nothing else changes.

## Rules

- **Do not edit or delete `asset-risk-v1`.** Versions are create-only. v1 stays registered (`AssetRiskModelVersion` and `MlModel asset-risk-v1`) so it can be compared.
- v1 keeps using its own saved feature list. Don't change how v1 trains or scores.
- Same pipeline and settings as v1, same training rows (2026-01-07 to 2026-11-22) and same holdout (from 2026-08-14).

## Steps (console)

```js
AssetRiskService.train('v2: added partsCost90d');   // about 1 minute, returns the asset-risk-v2 card (route CANDIDATE)
AssetRiskService.promote('asset-risk-v2');           // v2 CHAMPION, v1 RETIRED
AssetRiskService.score();                            // rescore with v2
```

1. Add the feature and check it by hand: pick one asset with parts in the last 90 days and compare the value to a direct sum of its PartUsage.
2. Run `train`. Show **v1 and v2 side by side** (AUC, precision and recall at the High threshold, number of features, trained time).
3. Run `promote`, then `score`.
4. List the assets whose risk band changed from v1 to v2. Before running `score`, save the current band for each equipment asset. Afterwards compare the new `AssetRiskScore` bands to the saved ones. (If `score()` already returns the band changes, use that.) Show asset, old band, new band, old risk, new risk.

## Checks (show actual vs expected)

| Check | Expected |
|---|---|
| v1 holdout AUC | about 0.85 (unchanged) |
| v2 holdout AUC | higher than v1, about 0.89 |
| Model page | v2 is active, v1 in the history table with its old metrics |
| Rescore | every equipment asset (48) has a score as of dataAsOf; a few assets move up a band |
| `partsCost90d` for one hand-checked asset | equals the direct sum |

The 0.89 figure hasn't been confirmed on this app's generated data. If v2's AUC is not higher than v1's, **do not tune until it is.** Report both numbers and the assets you checked.

## Reference files (filled in by the final build)

- Tag: `step-4-model`
- Files: (the final build writes the exact paths here)
