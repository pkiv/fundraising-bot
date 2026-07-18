import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import Browserbase from "@browserbasehq/sdk";
import "dotenv/config";

import {
  fundraisingAgentName,
  fundraisingResultSchema,
  fundraisingSystemPrompt,
  readConfiguredAgentId,
} from "../src/fundraising-agent.js";

const apiKey = process.env.BROWSERBASE_API_KEY?.trim();
if (!apiKey) throw new Error("BROWSERBASE_API_KEY is not configured.");

const bb = new Browserbase({ apiKey });
const createNewAgent = process.argv.includes("--new");
const existingAgentId = createNewAgent ? undefined : await readConfiguredAgentId();

const agent = existingAgentId
  ? await bb.agents.update(existingAgentId, {
      name: fundraisingAgentName,
      systemPrompt: fundraisingSystemPrompt,
      resultSchema: fundraisingResultSchema,
    })
  : await bb.agents.create({
      name: fundraisingAgentName,
      systemPrompt: fundraisingSystemPrompt,
      resultSchema: fundraisingResultSchema,
    });

const configPath = resolve(process.cwd(), ".browserbase-agent.json");
await writeFile(
  configPath,
  `${JSON.stringify({ agentId: agent.agentId, name: agent.name }, null, 2)}\n`,
  { mode: 0o600 },
);

console.log(`Browserbase Agent ready: ${agent.agentId}`);
console.log(`Saved local configuration to ${configPath}`);
