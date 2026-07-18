import { DefineFunction, Schema } from "deno-slack-sdk/mod.ts";

export const StartResearchFunction = DefineFunction({
  callback_id: "start_fundraising_research",
  title: "Start fundraising research",
  description:
    "Creates a private thread and starts Browserbase fundraising research",
  source_file: "slack/functions/start_research_handler.ts",
  input_parameters: {
    properties: {
      company: {
        type: Schema.types.string,
        description: "Company name or domain",
      },
      slack_user_id: {
        type: Schema.slack.types.user_id,
        description: "Requesting Slack user",
      },
    },
    required: ["company", "slack_user_id"],
  },
  output_parameters: {
    properties: {
      started: {
        type: Schema.types.boolean,
        description: "Whether the research was started",
      },
    },
    required: ["started"],
  },
});
