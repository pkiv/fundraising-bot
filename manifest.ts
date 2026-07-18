import { Manifest } from "deno-slack-sdk/mod.ts";

import { DeliverResearchFunction } from "./slack/functions/deliver_research.ts";
import { StartResearchFunction } from "./slack/functions/start_research.ts";
import DeliverResearchWorkflow from "./slack/workflows/deliver_research_workflow.ts";
import ResearchWorkflow from "./slack/workflows/research_workflow.ts";

export default Manifest({
  name: "Fundraising Research Bot",
  description:
    "Private company fundraising research powered by Browserbase Agents",
  icon: "assets/app_icon.png",
  functions: [StartResearchFunction, DeliverResearchFunction],
  workflows: [ResearchWorkflow, DeliverResearchWorkflow],
  outgoingDomains: ["api.browserbase.com"],
  botScopes: ["commands", "chat:write", "im:write"],
});
