import { DefineWorkflow, Schema } from "deno-slack-sdk/mod.ts";

import { StartResearchFunction } from "../functions/start_research.ts";

const ResearchWorkflow = DefineWorkflow({
  callback_id: "fundraising_research_workflow",
  title: "Research company funding",
  description:
    "Research a company’s complete fundraising history and investors",
  input_parameters: {
    properties: { interactivity: { type: Schema.slack.types.interactivity } },
    required: ["interactivity"],
  },
});

const form = ResearchWorkflow.addStep(Schema.slack.functions.OpenForm, {
  title: "Research company funding",
  interactivity: ResearchWorkflow.inputs.interactivity,
  submit_label: "Research",
  description:
    "The complete result will be delivered privately in a DM thread.",
  fields: {
    elements: [
      {
        name: "company",
        title: "Company name or domain",
        type: Schema.types.string,
        description: "For example: Browserbase or browserbase.com",
      },
    ],
    required: ["company"],
  },
});

ResearchWorkflow.addStep(StartResearchFunction, {
  company: form.outputs.fields.company,
  slack_user_id: ResearchWorkflow.inputs.interactivity.interactor.id,
});

export default ResearchWorkflow;
