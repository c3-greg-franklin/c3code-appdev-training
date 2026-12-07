# Step 8: Build and deploy

Goal: build the package with the platform's own CI/CD (Jarvis), deploy it to a test environment, then roll back. Load `c3-app-lifecycle` first. Use only what the platform provides. Do not add your own pipeline files, scripts or hosting.

## Before you deploy

- `npm run build` and `npm run lint` pass, and the package has no critical issues.
- The branch is pushed (step 7).
- Nothing in the package contains a host name, workspace name or credential specific to this person's workspace.

## Steps

1. Tell the person which test environment you are deploying to and what version or tag you are deploying. **Deploying creates or changes a running environment, so get an explicit yes first.**
2. Build the package using the platform's CI/CD.
3. Deploy to the test environment. Wait until it is ready, then check seed data and schema status.
4. Open the deployed app and verify:
   - the base counts (4 sites, 60 assets, 16 technicians, 30 failure events, 1,122 work orders; run `AssetCareSetup.run()` there if the data isn't loaded, then `AssetCareSetup.status()`)
   - PartUsage 2,995 only if the step 2 load was run in that environment. If not, say it still needs the Databricks connection set up in that environment, and don't ask for the token.
   - the dashboard shows real numbers
5. If the person wants the "Switch to final version" button to point at the deployed app, set `AssetCareConfig.finalVersionUrl` (and `versionLabel`) there. Don't change them otherwise.
6. **Roll back:** deploy the previous build (the version before this change). Wait for ready, and show the app is back to the earlier state (for example no Parts & Cost entry if you rolled back to before step 3).
7. Report what you deployed, the versions, how long each part took, and the link.

## Do not

- Do not deploy over anyone else's environment.
- Do not delete environments or data as part of the rollback.

There is no tag for this step.
