import assert from "node:assert/strict";
import test from "node:test";

import { buildFundingTask, parseFundingResult, type FundingResearch } from "./fundraising-agent.js";
import { formatFundingResearch, splitSlackMessage } from "./slack-format.js";

const fixture: FundingResearch = {
  runId: "run-123",
  sessionId: "session-123",
  result: {
    company: "Example & Co",
    website: "https://example.com",
    asOfDate: "2026-07-18",
    totalRaised: 12_500_000,
    currency: "USD",
    confidence: "high",
    summary: "Raised two rounds.",
    rounds: [
      {
        announcedDate: "2025-01-01",
        round: "Series A",
        amount: 10_000_000,
        currency: "USD",
        investors: ["Fund One", "Fund Two"],
        leadInvestors: ["Fund One"],
        sourceUrls: ["https://example.com/news"],
        notes: "Primary announcement.",
      },
    ],
    investors: [{ name: "Fund One", rounds: ["Series A"] }],
    sources: [{ title: "Announcement", url: "https://example.com/news", sourceType: "primary" }],
    notes: [],
  },
};

test("formats complete fundraising details for Slack", () => {
  const output = formatFundingResearch(fixture);
  assert.match(output, /Example &amp; Co/);
  assert.match(output, /\$12\.5M/);
  assert.match(output, /Fund One/);
  assert.match(output, /Browser session replay/);
});

test("splits oversized Slack messages without dropping content", () => {
  const input = ["alpha", "beta", "gamma", "delta"].join("\n");
  const chunks = splitSlackMessage(input, 10);
  assert.equal(chunks.join("\n"), input);
  assert.ok(chunks.every((chunk) => chunk.length <= 10));
});

test("parses the Browserbase Agents output wrapper", () => {
  assert.equal(parseFundingResult({ output: fixture.result }).company, "Example & Co");
});

test("puts the exact company directly in the Agent task", () => {
  const task = buildFundingTask('Acme "Research"');
  assert.match(task, /Acme \\"Research\\"/);
  assert.doesNotMatch(task, /%company%/);
  assert.throws(() => buildFundingTask("   "), /company name or domain is required/);
});
