# Step 7: GitHub

Goal: get the person's work into GitHub on their own branch, with a pull request. Use the GitHub connection the C3 Code workspace provides. Do not write your own CI/CD pipeline files.

## Before you commit

1. Show `git status` and the list of files that will be committed.
2. Check `.gitignore` keeps out tokens, secrets, `.env` files, credentials, lock files, local settings and generated folders. If a file in the list could hold a secret, stop and tell the person. **Never commit a Databricks token or any credential.** Search the changes for `dapi`, `token`, `password` and `secret` first.
3. The Databricks credentials were entered in the wizard or console and live in the platform's secret store, not in the package. If any credential value appears in a file, remove it, tell the person, and tell them to replace that token.

## Steps

1. Connect GitHub from the C3 Code **Settings** page if the workspace isn't connected yet. Tell the person what to click (the authorization happens in their browser). Never ask for a personal access token in chat.
2. From the workspace **Git** dropdown, create a personal branch named `training/<first-name>-<yyyymmdd>`. Don't work on `main`.
3. Commit with a clear message (for example `Add PartUsage, Databricks load and Parts & Cost`). Don't rewrite or squash history. No force pushes.
4. Push the branch.
5. Open a pull request into `main` that lists what was added in each step and the numbers from the step checks (2,995 PartUsage records, 12 orphans, $374,897.63, v1 vs v2 AUC). Do not merge it.
6. Give the person the full link to the pull request.

## Check

- `git log` shows the commits on the personal branch; `main` is unchanged.
- The pull request exists and lists the expected files.
- No secrets in the diff.

There is no tag for this step.
