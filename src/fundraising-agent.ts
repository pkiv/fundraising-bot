import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import Browserbase from "@browserbasehq/sdk";

const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED", "STOPPED", "TIMED_OUT"]);
const DEFAULT_POLL_INTERVAL_MS = 2_000;
const DEFAULT_TIMEOUT_MS = 10 * 60_000;

export const fundraisingAgentName = "Company Fundraising Researcher";

export const fundraisingSystemPrompt = `You are a meticulous company fundraising research agent. The run supplies a company name or domain.

Your job is to identify the exact company and report how much it has raised and from whom.

Research process:
1. Resolve the exact legal/company identity and official website. If the name is ambiguous, use the supplied domain or the strongest public evidence and explain the ambiguity.
2. Search the public web. Check Crunchbase when its public pages are accessible, but never log in, bypass a paywall, or circumvent access controls. Cross-check Crunchbase data against primary sources such as company announcements, investor portfolio pages, regulatory filings, and press releases. Reputable reporting may be used as a secondary source.
3. Find every publicly disclosed funding round, not just the latest round. For each round, capture the announcement date, round label, disclosed amount and currency, every named investor, every explicitly named lead investor, and supporting source URLs.
4. Return every monetary amount in base currency units, never in millions or billions shorthand. For example, $6.5M must be 6500000 and $67.5M must be 67500000.
5. Compute totalRaised only from disclosed funding amounts that can be reconciled. Do not add valuation, debt facilities, grants, acquisitions, or undisclosed rounds unless a source explicitly includes them in total funding. If reliable sources disagree, report the best-supported total and explain the discrepancy in notes.
6. Build a deduplicated investor list covering all rounds. Include every named institutional investor and every named individual or angel investor. Do not invent investors, round amounts, dates, or totals.
7. Every material claim must be supported by at least one URL. Prefer primary sources. Return direct source URLs, not search result URLs.

If public information is incomplete, return what is verified and clearly identify the missing or uncertain fields. Use the current date for asOfDate.`;

export const fundraisingResultSchema = {
  type: "object",
  properties: {
    company: { type: "string", description: "Resolved company name" },
    website: { type: "string", description: "Official company website URL" },
    asOfDate: { type: "string", description: "Research date in YYYY-MM-DD format" },
    totalRaised: {
      type: ["number", "null"],
      description:
        "Best-supported total disclosed funding in base currency units (for example, 67500000 for $67.5M), or null when it cannot be verified",
    },
    currency: { type: "string", description: "ISO currency code for totalRaised" },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    summary: { type: "string", description: "Short answer explaining total funding and key backers" },
    rounds: {
      type: "array",
      items: {
        type: "object",
        properties: {
          announcedDate: { type: "string", description: "YYYY-MM-DD when known" },
          round: { type: "string", description: "Seed, Series A, debt, or source wording" },
          amount: {
            type: ["number", "null"],
            description:
              "Disclosed round amount in base currency units (for example, 6500000 for $6.5M)",
          },
          currency: { type: "string", description: "ISO currency code" },
          investors: { type: "array", items: { type: "string" } },
          leadInvestors: { type: "array", items: { type: "string" } },
          sourceUrls: { type: "array", items: { type: "string" } },
          notes: { type: "string" },
        },
        required: [
          "announcedDate",
          "round",
          "amount",
          "currency",
          "investors",
          "leadInvestors",
          "sourceUrls",
          "notes",
        ],
      },
    },
    investors: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          rounds: { type: "array", items: { type: "string" } },
        },
        required: ["name", "rounds"],
      },
    },
    sources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          url: { type: "string" },
          sourceType: { type: "string", enum: ["primary", "secondary"] },
        },
        required: ["title", "url", "sourceType"],
      },
    },
    notes: { type: "array", items: { type: "string" } },
  },
  required: [
    "company",
    "website",
    "asOfDate",
    "totalRaised",
    "currency",
    "confidence",
    "summary",
    "rounds",
    "investors",
    "sources",
    "notes",
  ],
} as const;

export interface FundingRound {
  announcedDate: string;
  round: string;
  amount: number | null;
  currency: string;
  investors: string[];
  leadInvestors: string[];
  sourceUrls: string[];
  notes: string;
}

export interface FundingInvestor {
  name: string;
  rounds: string[];
}

export interface FundingSource {
  title: string;
  url: string;
  sourceType: "primary" | "secondary";
}

export interface FundingResearchResult {
  company: string;
  website: string;
  asOfDate: string;
  totalRaised: number | null;
  currency: string;
  confidence: "high" | "medium" | "low";
  summary: string;
  rounds: FundingRound[];
  investors: FundingInvestor[];
  sources: FundingSource[];
  notes: string[];
}

export interface FundingResearch {
  result: FundingResearchResult;
  runId: string;
  sessionId?: string;
}

interface AgentConfig {
  agentId?: string;
}

export async function readConfiguredAgentId(): Promise<string | undefined> {
  const fromEnvironment = process.env.BROWSERBASE_AGENT_ID?.trim();
  if (fromEnvironment) return fromEnvironment;

  try {
    const contents = await readFile(resolve(process.cwd(), ".browserbase-agent.json"), "utf8");
    const config = JSON.parse(contents) as AgentConfig;
    return config.agentId?.trim() || undefined;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    throw new Error(`Could not read .browserbase-agent.json: ${String(error)}`);
  }
}

export function parseFundingResult(value: unknown): FundingResearchResult {
  if (!value || typeof value !== "object") {
    throw new Error("Browserbase Agent completed without a structured result.");
  }

  const response = value as { output?: unknown };
  const candidate = (response.output ?? value) as Partial<FundingResearchResult>;
  if (
    typeof candidate.company !== "string" ||
    typeof candidate.summary !== "string" ||
    !Array.isArray(candidate.rounds) ||
    !Array.isArray(candidate.investors) ||
    !Array.isArray(candidate.sources) ||
    !Array.isArray(candidate.notes)
  ) {
    throw new Error("Browserbase Agent returned an unexpected result shape.");
  }

  return candidate as FundingResearchResult;
}

export function buildFundingTask(company: string): string {
  const query = company.trim();
  if (!query) throw new Error("A company name or domain is required.");

  return `Research the complete publicly disclosed fundraising history for the exact company input ${JSON.stringify(query)} and identify every named investor.`;
}

export async function runFundingResearch(
  company: string,
  options: {
    pollIntervalMs?: number;
    timeoutMs?: number;
    apiKey?: string;
    agentId?: string;
  } = {},
): Promise<FundingResearch> {
  const query = company.trim();
  if (!query) throw new Error("A company name or domain is required.");

  const apiKey = options.apiKey?.trim() || process.env.BROWSERBASE_API_KEY?.trim();
  if (!apiKey) throw new Error("BROWSERBASE_API_KEY is not configured.");

  const agentId = options.agentId?.trim() || (await readConfiguredAgentId());
  if (!agentId) {
    throw new Error("No fundraising Agent is configured. Run `npm run setup:agent` first.");
  }

  const bb = new Browserbase({ apiKey });
  const created = await bb.agents.runs.create({
    agentId,
    task: buildFundingTask(query),
    browserSettings: { proxies: true, verified: true },
  });

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const run = await bb.agents.runs.retrieve(created.runId);
    if (!TERMINAL_STATUSES.has(run.status)) {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, pollIntervalMs));
      continue;
    }

    if (run.status !== "COMPLETED") {
      const cause = run.cause?.message || run.cause?.code || "No failure detail was provided.";
      throw new Error(`Browserbase Agent run ${run.status.toLowerCase()}: ${cause}`);
    }

    return {
      result: parseFundingResult(run.result),
      runId: run.runId,
      sessionId: run.sessionId,
    };
  }

  throw new Error(`Browserbase Agent run ${created.runId} did not finish within ${timeoutMs / 1000} seconds.`);
}
