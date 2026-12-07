# Step 5: In-app assistant

Goal: an Agentix assistant inside the app that answers questions about assets, work orders, parts cost and risk, using the risk scores as a tool. Load `c3-dynamic-agents` (and `c3-agent` for a GenaiCore agent) and the `embed-agentix-chat` skill first.

First check what the base already has. The Agentix chat side panel (`ui/react/src/components/AssistantPanel/`, a vendored library in `ui/agentix-chat-ui/` that you must never edit) may already be in the UI. If it is, you only need to create the agent and its tools. If the Agentix dependency or the panel is missing, add them following the `embed-agentix-chat` skill and say what you added.

## What to build

- One agent, named **AssetCareAssistant**.
- Tools, each a thin call over entity types or the existing service:
  - risk: `AssetRiskService.explainRisk(assetId)` (one sentence with band, probability, drivers and model version), and the current `AssetRiskScore` of an asset or site
  - assets: fetch and filter by site, type, status, risk band
  - work orders: fetch and filter by site, status, priority, overdue (use `WorkOrder.overdueFilter()`; don't re-implement "overdue")
  - parts cost: PartUsage totals by site, supplier, part and date range, relative to `dataAsOf`
- Instructions that say: today is `dataAsOf` (from `appInfo()`), money is in USD, answer only from tool results, say when a tool returns nothing, and never invent data.
- The tools run **as the signed-in user**. Do not use a service call that reads more than the person is allowed to see. Step 6 depends on this.

## Check it (ask these, and check each answer yourself against the data)

| Question | Expected |
|---|---|
| "Why is NP-CWS-02 high risk?" | its drivers, band and probability, matching its current AssetRiskScore |
| "Which five assets at North Plant are most at risk, and why?" | the five North Plant equipment assets with the highest current risk, with their top drivers |
| "How many work orders are overdue?" | **18** |
| "What did we spend on parts at North Plant?" | the same figure as the Parts & Cost screen filtered to North Plant ($80,362.51) |

If an answer is wrong, find out whether the tool returned the wrong data or the assistant misread it, fix that, and ask again. Never change the expected answer.

## Reference files (filled in by the final build)

- Tag: `step-5-agent`
- Files: (the final build writes the exact paths here)
