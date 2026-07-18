const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED", "STOPPED", "TIMED_OUT"]);
const POLL_INTERVAL_MS = 2_000;
const TIMEOUT_MS = 13 * 60_000;

interface FundingRound {
  announcedDate: string;
  round: string;
  amount: number | null;
  currency: string;
  investors: string[];
  leadInvestors: string[];
  sourceUrls: string[];
  notes: string;
}

interface FundingResearchResult {
  company: string;
  website: string;
  asOfDate: string;
  totalRaised: number | null;
  currency: string;
  confidence: "high" | "medium" | "low";
  summary: string;
  rounds: FundingRound[];
  investors: Array<{ name: string; rounds: string[] }>;
  sources: Array<{ title: string; url: string; sourceType: "primary" | "secondary" }>;
  notes: string[];
}

interface FundingResearch {
  result: FundingResearchResult;
  runId: string;
  sessionId?: string;
}

interface AgentRun {
  runId: string;
  status: string;
  result?: unknown;
  sessionId?: string;
  cause?: { message?: string; code?: string };
}

async function browserbaseRequest<T>(
  path: string,
  apiKey: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`https://api.browserbase.com${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-BB-API-Key": apiKey,
      ...init.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Browserbase returned HTTP ${response.status}${detail ? `: ${detail}` : "."}`);
  }
  return (await response.json()) as T;
}

function parseFundingResult(value: unknown): FundingResearchResult {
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

export async function runFundingResearch(
  company: string,
  apiKey: string,
  agentId: string,
): Promise<FundingResearch> {
  const query = company.trim();
  if (!query) throw new Error("A company name or domain is required.");

  const created = await browserbaseRequest<AgentRun>("/v1/agents/runs", apiKey, {
    method: "POST",
    body: JSON.stringify({
      agentId,
      task: `Research the complete publicly disclosed fundraising history for the exact company input ${JSON.stringify(query)} and identify every named investor.`,
      browserSettings: { proxies: true, verified: true },
    }),
  });
  const deadline = Date.now() + TIMEOUT_MS;

  while (Date.now() < deadline) {
    const run = await browserbaseRequest<AgentRun>(`/v1/agents/runs/${created.runId}`, apiKey);
    if (!TERMINAL_STATUSES.has(run.status)) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      continue;
    }
    if (run.status !== "COMPLETED") {
      const cause = run.cause?.message || run.cause?.code || "No failure detail was provided.";
      throw new Error(`Browserbase Agent run ${run.status.toLowerCase()}: ${cause}`);
    }
    return {
      result: parseFundingResult(run.result),
      runId: run.runId,
      ...(run.sessionId ? { sessionId: run.sessionId } : {}),
    };
  }

  throw new Error(`Browserbase Agent run ${created.runId} did not finish within 780 seconds.`);
}

function escapeSlack(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function formatMoney(amount: number | null, currency: string): string {
  if (amount === null || !Number.isFinite(amount)) return "Undisclosed";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency}`.trim();
  }
}

function formatLink(url: string, label = "source"): string {
  const safeUrl = url.trim();
  if (!/^https?:\/\//i.test(safeUrl)) return escapeSlack(safeUrl);
  return `<${safeUrl}|${escapeSlack(label)}>`;
}

export function formatFundingResearch(research: FundingResearch): string {
  const { result } = research;
  const lines: string[] = [
    `*${escapeSlack(result.company)} — fundraising*`,
    `*Total raised:* ${formatMoney(result.totalRaised, result.currency)}`,
    `*As of:* ${escapeSlack(result.asOfDate)}  •  *Confidence:* ${escapeSlack(result.confidence)}`,
    escapeSlack(result.summary),
  ];

  if (result.website) lines.push(`*Website:* ${formatLink(result.website, result.website)}`);
  lines.push("", `*Rounds (${result.rounds.length})*`);
  if (result.rounds.length === 0) lines.push("No publicly disclosed rounds were verified.");

  for (const round of result.rounds) {
    const investors = round.investors.length > 0
      ? round.investors.map(escapeSlack).join(", ")
      : "Not disclosed";
    const leads = round.leadInvestors.length > 0
      ? `; led by ${round.leadInvestors.map(escapeSlack).join(", ")}`
      : "";
    const sources = round.sourceUrls
      .map((url, index) => formatLink(url, `source ${index + 1}`))
      .join(" · ");
    lines.push(
      `• *${escapeSlack(round.announcedDate || "Date unknown")} — ${escapeSlack(round.round)}:* ${formatMoney(round.amount, round.currency)}`,
      `  Investors: ${investors}${leads}`,
      ...(round.notes ? [`  ${escapeSlack(round.notes)}`] : []),
      ...(sources ? [`  ${sources}`] : []),
    );
  }

  lines.push("", `*All named investors (${result.investors.length})*`);
  if (result.investors.length === 0) lines.push("No investors were publicly verified.");
  for (const investor of result.investors) {
    const rounds = investor.rounds.length > 0
      ? ` — ${investor.rounds.map(escapeSlack).join(", ")}`
      : "";
    lines.push(`• ${escapeSlack(investor.name)}${rounds}`);
  }

  lines.push("", `*Sources (${result.sources.length})*`);
  for (const [index, source] of result.sources.entries()) {
    lines.push(`• ${formatLink(source.url, `${index + 1}. ${source.title}`)} (${source.sourceType})`);
  }
  if (result.notes.length > 0) {
    lines.push("", "*Notes*");
    for (const note of result.notes) lines.push(`• ${escapeSlack(note)}`);
  }
  lines.push("", `<https://browserbase.com/agents/runs/${research.runId}|Browserbase Agent run>`);
  if (research.sessionId) {
    lines.push(`<https://browserbase.com/sessions/${research.sessionId}|Browser session replay>`);
  }
  return lines.join("\n");
}

export function splitSlackMessage(text: string, limit: number): string[] {
  if (text.length <= limit) return [text];
  const chunks: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    if (line.length > limit) {
      if (current) chunks.push(current);
      current = "";
      for (let offset = 0; offset < line.length; offset += limit) {
        chunks.push(line.slice(offset, offset + limit));
      }
      continue;
    }
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length > limit) {
      chunks.push(current);
      current = line;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
