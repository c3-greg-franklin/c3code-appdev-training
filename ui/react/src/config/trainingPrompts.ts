/**
 * The training prompts attendees paste into C3 Code, in order. Shown on the Follow along tab of the workshop modal
 * (`WorkshopButton`). Keep the steps in step with the prompt sheet at the top of TRAINING.md. The capstone
 * projects live in `capstoneProjects.ts`.
 */

/** Theme of a step, shown as a small tag next to its title. */
export type PromptTopic =
  "Data" | "Screens" | "Model" | "Assistant" | "Security" | "Operations";

export interface TrainingPrompt {
  /** Step number in the training. */
  step: number;
  /** Short title shown above the prompt. */
  title: string;
  /** Theme of the step. */
  topic: PromptTopic;
  /** Exactly what the attendee pastes into C3 Code. */
  prompt: string;
  /** Something to do before sending the prompt, if any. */
  before?: string;
  /** Settings to enter before sending the prompt, each shown on its own line. */
  settings?: TrainingSetting[];
}

/** One setting shown under "Before you send it", e.g. a connection value to paste into Data Fusion. */
export interface TrainingSetting {
  /** Name of the setting, as the form labels it. */
  label: string;
  /** The value. Shown in a monospace font, with a copy button unless `hint` is set. */
  value: string;
  /** When true, `value` is an instruction (e.g. "Ask your facilitator"), not something to copy. */
  hint?: boolean;
}

export const TRAINING_PROMPTS: TrainingPrompt[] = [
  {
    step: 1,
    title: "New entity type PartUsage",
    topic: "Data",
    prompt:
      "Add a new entity type PartUsage that records a part used on a WorkOrder. Fields: partNumber, description, quantity, unitCost, totalCost, supplier, usedAt, and a reference to WorkOrder.",
  },
  {
    step: 2,
    title: "Parts on a work order",
    topic: "Data",
    prompt:
      "Add a partsUsed collection to WorkOrder that lists its PartUsage records, and a totalPartsCost field that adds up their totalCost.",
  },
  {
    step: 3,
    title: "Costliest work orders",
    topic: "Data",
    prompt:
      "Add a function costliestWorkOrders(limit) on WorkOrder that returns the work orders with the highest totalPartsCost.",
  },
  {
    step: 4,
    title: "Load part usage from Databricks",
    topic: "Data",
    before:
      "Create the Databricks connection in Data Fusion: New Tab → Data → Data Connector Wizard. Enter these settings, then test the connection. The token goes in the wizard, never in chat.",
    settings: [
      {
        label: "Server URL",
        value: "https://dbc-08a91562-33f0.cloud.databricks.com:443",
      },
      { label: "HTTP path", value: "/sql/1.0/warehouses/f3e5e1160fe06e4c" },
      { label: "Key (token)", value: "Ask your facilitator", hint: true },
    ],
    prompt:
      "Please load my PartUsage databricks instance into my PartUsage Entity Type",
  },
  {
    step: 5,
    title: "Parts Insights dashboard",
    topic: "Screens",
    prompt:
      "Build a Parts Insights dashboard from the PartUsage records we just loaded, and make it eye-catching: headline tiles for total parts spend, part lines and average parts cost per work order; a top 10 leaderboard of the parts with the highest total spend; a monthly spend trend chart; and a donut chart of spend by supplier. Add a site filter that updates everything on the screen, and when I click a part in the leaderboard, show every time it was used. Add it to the navigation.",
  },
  {
    step: 6,
    title: "Edit a part line",
    topic: "Screens",
    prompt:
      "On the Parts Insights screen, let me edit a part usage record: in a part's usage list, add an Edit button that opens a form for quantity, unit cost and supplier. Save the change to PartUsage, show the new total cost, and refresh the tiles and charts so the change shows up straight away.",
  },
  {
    step: 7,
    title: "How the risk model works",
    topic: "Model",
    prompt:
      "Explain how AssetRiskModel works in plain words: what it predicts, which features it uses, and where the risk scores and risk bands come from.",
  },
  {
    step: 8,
    title: "Change the High risk threshold",
    topic: "Model",
    prompt:
      "Change the High risk threshold from 0.7 to 0.6, rescore every asset, and list the assets whose risk band changed. Don't change the model itself.",
  },
  {
    step: 9,
    title: "New model version with parts cost",
    topic: "Model",
    prompt:
      "Set the risk threshold back to .7 and rescore the assets. Then, add a feature partsCost90d to AssetRiskModel: the total PartUsage cost on the asset's work orders in the 90 days before the score date. Retrain it as a new version and show me its metrics side by side with v1. If the new version is better, make that active",
  },
  {
    step: 10,
    title: "Assistant side panel",
    topic: "Assistant",
    prompt: "Please add an agentix side panel to this application",
  },
  {
    step: 11,
    title: "Viewer role",
    topic: "Security",
    prompt:
      "Using the roles and permissions skill, add a Viewer role that can read assets, work orders and risk scores across every site but can't edit anything. It can't read PartUsage at all, so it sees no part costs and no Parts Insights screen. Hide totalPartsCost in the UI, and don't let it run the model.",
  },
  {
    step: 12,
    title: "Find the latest error",
    topic: "Operations",
    prompt:
      "Find the most recent error in this app's logs and explain what caused it.",
  },
];
