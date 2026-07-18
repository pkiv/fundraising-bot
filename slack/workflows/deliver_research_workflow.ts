import { DefineWorkflow, Schema } from "deno-slack-sdk/mod.ts";

import { DeliverResearchFunction } from "../functions/deliver_research.ts";

const DeliverResearchWorkflow = DefineWorkflow({
  callback_id: "deliver_fundraising_research_workflow",
  title: "Deliver fundraising research",
  description: "Receives completed Browserbase fundraising research",
  input_parameters: {
    properties: {
      channel_id: { type: Schema.slack.types.channel_id },
      thread_ts: { type: Schema.types.string },
      chunks_json: { type: Schema.types.string },
      error: { type: Schema.types.string },
    },
    required: ["channel_id", "thread_ts", "chunks_json", "error"],
  },
});

DeliverResearchWorkflow.addStep(DeliverResearchFunction, {
  channel_id: DeliverResearchWorkflow.inputs.channel_id,
  thread_ts: DeliverResearchWorkflow.inputs.thread_ts,
  chunks_json: DeliverResearchWorkflow.inputs.chunks_json,
  error: DeliverResearchWorkflow.inputs.error,
});

export default DeliverResearchWorkflow;
