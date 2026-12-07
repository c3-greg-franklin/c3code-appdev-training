# Step 3: UI, a new screen and then an edit to it

Goal: two UI changes on the same page. First build a net new screen from the PartUsage data they just loaded. Then make an edit to that same screen. Load `c3-frontend` first, and copy from the existing Assets and Work Orders pages (`ui/react/src/pages/`) so the new screen looks like the rest of the app.

Everything reads PartUsage with entity fetches and fetchCount through `api/assetCareApi.ts` (add `partUsage` fetch helpers there), so data permissions still apply (a Technician only gets their own site, and step 6 depends on this). Do not add a service method that aggregates for the screen. Show the real server error when a call fails.

This step has two parts. Do part A, check it, commit it, and only then do part B when the person asks for it.

## Part A: new screen, Parts & Cost

- File `ui/react/src/pages/Parts/PartsPage.tsx`, route `/parts` in `App.tsx`, and a navigation entry named **Parts & Cost** in `config/navigation.ts` (after Work Orders).
- A table of PartUsage with these columns: part number, description, work order, quantity, total cost, supplier, used on.
- Filters for **site** and **supplier**. Site is the site of the work order's asset (`workOrder.asset.site`). Supplier lists the distinct suppliers.
- A **Total cost** tile that follows the filters.
- Orphans (12 records whose work order doesn't exist) have no site. They show in the table and the total while the site filter is empty, and drop out as soon as a site is chosen. Don't hide them and don't invent a site for them.
- Do not add a chart, a date filter, or anything else yet.

### Checks for part A

| Check | Expected |
|---|---|
| No filters: rows and total cost tile | 2,995 rows, **$374,897.63** |
| Supplier Westbridge Electric | total **$131,947.94** |
| Site South Plant | $106,988.53 |
| Site North Plant | $80,362.51 |
| Signed in as maria.lopez@example.com | North Plant only (665 rows), no other sites in the filter |

Commit as `Step 3a: Parts & Cost screen`.

## Part B: edit the same screen, add the top 10 parts chart

Edit `PartsPage.tsx` (and the API helper) and add a bar chart of the **top 10 parts by total cost**, grouped by part number, with the part description shown. The chart must follow the filters: choosing a site or supplier changes the chart and the total cost tile together. Use the same chart component the other pages use (`components/charts/EChart.tsx`). Do not change the table, the filters or the tile, and do not touch any other page.

### Checks for part B

| Check | Expected |
|---|---|
| No filters, bar 1 | SNS-8101 Vibration sensor, $64,297.34 |
| No filters, bar 2 | BRG-5001 Deep groove ball bearing 6310, $29,663.63 |
| No filters, bar 10 | SNS-8102 Temperature probe RTD, $14,387.15 |
| Supplier Westbridge Electric | the chart and the total tile ($131,947.94) both change |
| Clearing the filters | back to the no-filter values |

For every check, also run the underlying fetch on the server and compare it to what the screen shows.

## Both parts

- Run the app and click through the screen as Admin and once as maria.lopez@example.com, signed in as that user, not only through backend calls.
- Replay every call the screen makes on the server and confirm it returns real records.
- `npm run build` and `npm run lint` pass.
- Commit as `Step 3b: top 10 parts chart on Parts & Cost`, and tag `step-3-ui`.

The work order page's "Parts used" placeholder and the dashboard are not part of this step. Leave them as they are.

## Reference files (filled in by the final build)

- Tag: `step-3-ui`
- Files: (the final build writes the exact paths here)
