# Step 1: New type PartUsage

Goal: add a type, relate it to an existing one, add a calc and a function, test with records, then check a count.

## Type: PartUsage (`src/PartUsage.c3typ`, entity type)

Use the source ids as C3 ids. Do not declare `id` or `name`.

| Field | Type | Notes |
|---|---|---|
| workOrder | WorkOrder | the work order the part was used on |
| partNumber | string | |
| description | string | |
| quantity | int | |
| unitCost | double | |
| totalCost | double | **stored calc** `quantity * unitCost`. Write the expression **without quotes**: `stored calc 'quantity * unitCost'` is a string literal and stays null. The transform in step 2 does not map it. |
| supplier | string | |
| usedAt | datetime | |

Add a doc comment to the type and every field.

## Changes to WorkOrder (`src/WorkOrder.c3typ`, `src/WorkOrder.js`)

- `partsUsed: [PartUsage](workOrder)` (the inverse collection)
- `totalPartsCost: double stored calc sum(partsUsed.totalCost)` (stored, so it can be sorted and filtered on)
- `costliestWorkOrders(limit: int): [WorkOrder]` as a **static** server-side JS function. It runs a fetch with `filter: 'exists(totalPartsCost)'` and `order: 'descending(totalPartsCost)'` (without the filter, nulls sort first), limited to `limit`. Follow `c3-backend-code`.

## Roles

- `allow:PartUsage:read:` on Admin, plus `write:` and `delete:` for Admin. Add `allow:WorkOrder::costliestWorkOrders` to the roles that need it.
- Technician data permission: `PartUsage:read::(workOrder.asset.site.technicians.email == _context.userId)`.
- Follow the format of the existing role files in `metadata/Role/`.

## Do not

- Do not build the Parts & Cost screen (step 3) or load any data from Databricks (step 2).
- Do not give PartUsage a different name, such as PartsUsed or Part.
- Do not make `totalCost` a plain field.

## Test records (then delete them)

1. Create two PartUsage records on **WO-10001** (it has no parts in the real data) with ids `TEST-1` and `TEST-2`, each with a quantity and unit cost.
2. Refresh the stored calcs: `WorkOrder.refreshCalcFields(RefreshCalcFieldsSpec.make({ ids: ['WO-10001'], sync: true }))` (and the same on `PartUsage` if `totalCost` is still empty).
3. Confirm `WorkOrder.get('WO-10001', 'totalPartsCost')` equals the sum of quantity x unitCost of the two records.
4. Delete both test records, refresh again, and show WO-10001 has no parts and PartUsage count is 0.

## Rollup check

Count work orders by site (and by status). Expected: **1,122** work orders: North Plant 273, South Plant 287, East Terminal 273, West Depot 289. The total of the rollup must equal the total WorkOrder count. If it doesn't, explain why before moving on.

## Reference files (filled in by the final build)

- Tag: `step-1-new-type`
- Files: (the final build writes the exact paths here)
