import type { FundingResearch } from "./fundraising-agent.js";

const SLACK_MESSAGE_LIMIT = 38_000;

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
    const investors = round.investors.length > 0 ? round.investors.map(escapeSlack).join(", ") : "Not disclosed";
    const leads = round.leadInvestors.length > 0 ? `; led by ${round.leadInvestors.map(escapeSlack).join(", ")}` : "";
    const sources = round.sourceUrls.map((url, index) => formatLink(url, `source ${index + 1}`)).join(" · ");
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
    const rounds = investor.rounds.length > 0 ? ` — ${investor.rounds.map(escapeSlack).join(", ")}` : "";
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

export function splitSlackMessage(text: string, limit = SLACK_MESSAGE_LIMIT): string[] {
  if (text.length <= limit) return [text];

  const chunks: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    if (line.length > limit) {
      if (current) {
        chunks.push(current);
        current = "";
      }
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
