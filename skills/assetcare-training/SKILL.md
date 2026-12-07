---
name: assetcare-training
description: |
  Exact recipes for the AssetCare C3 Code training app, so every attendee gets the same result. Use whenever someone working in the AssetCare app asks to: add a "Days since last maintenance" column to the Assets list; create the PartUsage type or WorkOrder.partsUsed / totalPartsCost / costliestWorkOrders; connect to Databricks or load the part_usage table (SourcePartUsage, SourcePartUsage-PartUsage transform, SqlSourceCollection); build the Parts & Cost screen, or edit it (a top 10 parts by cost chart that follows the filters); add the partsCost90d feature, retrain or compare AssetRiskModel versions, make v2 active, rescore; add the in-app assistant or Agentix agent; add the Viewer role; connect GitHub, commit, push or open a pull request; build, deploy, promote or roll back; or says "next step", "training step", "TRAINING.md", "final version". Also use to check any of that work against the expected answers.
---

# AssetCare training: exact recipes

AssetCare is the shared training app. Attendees extend it step by step, and every attendee must end up with the same names, the same files and the same numbers. This skill fixes the names, the order and the expected answers. For platform syntax (type files, transforms, metrics, roles, ML), load the matching C3 skill and follow it. This skill only decides what to build.

## Ground rules (apply to every step)

1. **Find the step.** Match the request to a step below and load only that step's reference file. If the request fits no step, do it normally and follow the rules here.
2. **Plan first.** Before editing anything, say in a few lines which files and types you will add or change, then wait for a yes unless the person already told you to go ahead.
3. **Use the fixed names.** Type, field, file, role, model and tag names in the reference files are exact. Do not rename them, add synonyms or "improve" them. The next step, the final version and the expected answers all depend on them.
4. **One step at a time.** Do only the step asked for. Never build part of a later step. Never edit `AssetCareConfig.finalVersionUrl`, `versionLabel` or `VersionSwitchButton`; those belong to the "Switch to final version" button.
5. **Check against the expected answers.** Every step ends with checks. Run them, compare to the expected numbers, and show both. If a number is different, stop and say so. Do not change the data, loosen the check or edit the expected answer to make it pass.
6. **Never run credential code.** For Databricks, give the person the credential snippet from `references/step-2-databricks.md` and tell them to run it in the console and enter the token themselves. Never paste, ask for, log or store a token anywhere: not in code, not in chat, not in a file, not in git.
7. **"Today" is `AssetCareConfig.dataAsOf` (2026-12-07 00:00 UTC).** Never use the real clock or `new Date()` for anything that affects a number. Windows are `[dataAsOf - N days, dataAsOf)`.
8. **Read through the platform, not around it.** Screens read entity types with fetch / fetchCount so data permissions apply. Don't add a service method that aggregates on the person's behalf unless a step says so; nested server calls skip data permissions.
9. **Real errors.** When a call fails, show the real server message in the UI. No mock data, no silent fallbacks.
10. **Finish each step the same way:** `npm run build` and `npm run lint` pass; the package has no issues (`Pkg.Issue` / `readPkgIssues` clean); smoke-test every method you wrote; run the step's checks; commit with the message `Step N: <name>`; and tell the person the tag name to use (`step-N-...`).
11. **Package facts.** The repository root is the C3 package `assetCare` (the manifest `assetCare.c3pkg.json` is at the root). Backend files are in `src/`, `metadata/`, `config/`, `data/` and `seed/`; the React app is in `ui/react/src/`. `README.md` and `TRAINING.md` at the root describe the same steps; if they and this skill disagree, say so instead of picking one silently.
12. **Starting over.** The base can be restored: reset the code to the base from the Git menu, then press the restart icon at the bottom of the left navigation (it runs `AssetCareSetup.resetToBase()` and takes about 2 minutes). Offer this if a step has gone wrong and the person wants a clean start.
13. **Catch-up and reference solutions.** The finished code for each step is at the git tag named in its reference file. If the repo has those tags, `git diff <previous tag>..<tag>` shows exactly which files change. Use it to match file names and structure, then write the change for this person's code. If the person is behind, `git checkout <tag>` on a new branch brings them to that step.

## Steps

| Step | When the person asks for... | Load | Tag after |
|---|---|---|---|
| 0 | a "Days since last maintenance" column on the Assets list | `references/step-0-warmup.md` | `step-0-warmup` |
| 1 | a new PartUsage type, partsUsed / totalPartsCost on work orders, costliestWorkOrders, or a count-by-site rollup | `references/step-1-new-type.md` | `step-1-new-type` |
| 2 | connecting to Databricks, loading part_usage, SourcePartUsage, the transform, duplicates or orphans | `references/step-2-databricks.md` | `step-2-databricks` |
| 3 | a new Parts & Cost screen on the PartUsage data, or an edit to that same screen (the top 10 parts chart) | `references/step-3-ui.md` | `step-3-ui` |
| 4 | the partsCost90d feature, retraining, v1 vs v2, making v2 active, rescoring | `references/step-4-model.md` | `step-4-model` |
| 5 | an in-app assistant or Agentix agent | `references/step-5-assistant.md` | `step-5-agent` |
| 6 | a Viewer role, or changing what a role can see | `references/step-6-role.md` | `step-6-role` |
| 7 | connecting GitHub, a branch, commit, push or pull request | `references/step-7-github.md` | none |
| 8 | build, deploy, test environment, promote or roll back | `references/step-8-deploy.md` | none |

Facts that several steps use (data sizes, expected totals, Databricks locations, base counts) are in `references/data-facts.md`. Read it when you need a number.

## If the base looks different from what a step expects

If a type, field or file a step depends on is missing or has a different name (for example the person changed it earlier), do not guess. Say what is different, and ask whether to adapt the step to their code or restore the base.
