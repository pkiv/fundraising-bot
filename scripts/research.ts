import "dotenv/config";

import { runFundingResearch } from "../src/fundraising-agent.js";

const company = process.argv.slice(2).join(" ").trim();
if (!company) {
  console.error("Usage: npm run research -- <company name or domain>");
  process.exit(1);
}

const research = await runFundingResearch(company);
console.log(JSON.stringify(research.result, null, 2));
console.log(`\nAgent run: https://browserbase.com/agents/runs/${research.runId}`);
if (research.sessionId) {
  console.log(`Session replay: https://browserbase.com/sessions/${research.sessionId}`);
}
