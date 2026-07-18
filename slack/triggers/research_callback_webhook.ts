import { TriggerTypes } from "deno-slack-api/mod.ts";
import type { Trigger } from "deno-slack-api/types.ts";

import DeliverResearchWorkflow from "../workflows/deliver_research_workflow.ts";

const trigger: Trigger<typeof DeliverResearchWorkflow.definition> = {
  type: TriggerTypes.Webhook,
  name: "Fundraising research callback",
  workflow: `#/workflows/${DeliverResearchWorkflow.definition.callback_id}`,
  inputs: {
    channel_id: { value: "{{data.channel_id}}" },
    thread_ts: { value: "{{data.thread_ts}}" },
    chunks_json: { value: "{{data.chunks_json}}" },
    error: { value: "{{data.error}}" },
  },
};

export default trigger;
