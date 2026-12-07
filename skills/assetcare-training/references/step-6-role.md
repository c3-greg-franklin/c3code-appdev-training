# Step 6: Viewer role

Goal: add a role that sees everything except part costs, and can't edit or run the model. Load `c3-access-control` first and follow the format of `metadata/Role/AssetCare.Role.Admin.json` and `AssetCare.Role.Technician.json`.

## The role (fixed)

File `metadata/Role/AssetCare.Role.Viewer.json`, role id `AssetCare.Role.Viewer`.

**Can:**
- read all sites (no row-level limit; that is the difference from Technician): `Site`, `Asset`, `Technician`, `WorkOrder`, `FailureEvent`, `AssetRiskScore`, `AssetSensorSeries`, `AssetRiskModelVersion`
- call `allow:Asset::sensorHistory` (the charts)
- call `allow:AssetCareService::appInfo`

**Can't:**
- read **PartUsage at all** (no `allow:PartUsage...` entry of any kind)
- write or delete anything, and no `WorkOrder::changeStatus`
- call `AssetRiskService` (no Score now, no training)
- call `AssetCareSetup`

## UI

Add a `canSeeParts` capability to `AssetCareService.appInfo` (computed with `Authorizer.isAuthorized('PartUsage', 'fetch', null, true)`, not a hand-written role check). When it is false, the UI must:

- hide the **Parts & Cost** navigation entry (and the `/parts` route shows "You don't have access" if opened directly)
- hide the `totalPartsCost` column or value wherever the UI shows it
- hide **Score now** and the work order status control
- make the assistant say it can't see parts cost (its PartUsage tool is denied by the server), instead of inventing a number

**Known limit:** the server blocks PartUsage completely, but `totalPartsCost` is a stored value on WorkOrder, and a Viewer can read WorkOrder. Hiding it is done in the UI only. Say this plainly in the final report. Do not claim the field is secured on the server.

## Test user

Create a test user with `TestIdp.createUser('viewer@example.com', 'Vik', 'Viewer', 'viewer@example.com')` and add them to the Viewer group (follow how `AssetCareSetup.run()` creates the other test users, and add this one there so it is safe to run twice).

## Check as the Viewer, signed in as that user

Switch with `<appUrl>/testidp/assumeUser/viewer@example.com` (and `<appUrl>/testidp/unassumeUser` to go back). Check that:

| Check | Expected |
|---|---|
| Navigation | no Parts & Cost |
| Dashboard | no Score now |
| Assets list | all 60 assets visible (all four sites) |
| Work order status control | hidden |
| A direct `PartUsage.fetch` run as the Viewer | denied with an authorization error |
| `AssetRiskService.score()` as the Viewer | denied with an authorization error |
| Admin and Technician | behave as before (a North Plant technician still sees only North Plant) |

## Reference files (filled in by the final build)

- Tag: `step-6-role`
- Files: (the final build writes the exact paths here)
