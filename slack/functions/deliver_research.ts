import { DefineFunction, Schema } from "deno-slack-sdk/mod.ts";

export const DeliverResearchFunction = DefineFunction({
  callback_id: "deliver_fundraising_research",
  title: "Deliver fundraising research",
  description:
    "Posts a completed Browserbase Agent result into its private Slack thread",
  source_file: "slack/functions/deliver_research_handler.ts",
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
