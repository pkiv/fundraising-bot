import { TriggerContextData, TriggerTypes } from "deno-slack-api/mod.ts";
import type { Trigger } from "deno-slack-api/types.ts";

import ResearchWorkflow from "../workflows/research_workflow.ts";

const trigger: Trigger<typeof ResearchWorkflow.definition> = {
  type: TriggerTypes.Shortcut,
  name: "Research company funding",
  description: "Find how much a company raised and every named investor",
  workflow: `#/workflows/${ResearchWorkflow.definition.callback_id}`,
  inputs: {
    interactivity: { value: TriggerContextData.Shortcut.interactivity },
  },
};

export default trigger;
