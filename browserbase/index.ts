import { defineFn } from "@browserbasehq/sdk-functions";

import { formatFundingResearch, runFundingResearch, splitSlackMessage } from "./research.js";

interface FunctionParams {
  company: string;
  browserbaseApiKey: string;
  agentId: string;
  callbackUrl: string;
  channelId: string;
  threadTs: string;
}

function parseParams(value: unknown): FunctionParams {
  if (!value || typeof value !== "object") throw new Error("Function parameters are required.");
  const params = value as Partial<FunctionParams>;
  for (const key of [
    "company",
    "browserbaseApiKey",
    "agentId",
    "callbackUrl",
    "channelId",
    "threadTs",
  ] as const) {
    if (typeof params[key] !== "string" || !params[key]?.trim()) {
      throw new Error(`Missing Function parameter: ${key}`);
    }
  }
  new URL(params.callbackUrl!);
  return params as FunctionParams;
}

type CallbackPayload = {
  channel_id: string;
  thread_ts: string;
  chunks_json: string;
  error: string;
};

async function postCallback(url: string, payload: CallbackPayload): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Slack callback failed with HTTP ${response.status}.`);
  }
}

defineFn(
  "fundraising-research",
  async (_context, rawParams) => {
    const params = parseParams(rawParams);

    try {
      const research = await runFundingResearch(
        params.company,
        params.browserbaseApiKey,
        params.agentId,
      );
      const chunks = splitSlackMessage(formatFundingResearch(research), 3_500);

      await postCallback(params.callbackUrl, {
        channel_id: params.channelId,
        thread_ts: params.threadTs,
        chunks_json: JSON.stringify(chunks),
        error: "",
      });

      return {
        ok: true,
        company: params.company,
        runId: research.runId,
        sessionId: research.sessionId ?? null,
        messageCount: chunks.length,
        error: null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await postCallback(params.callbackUrl, {
        channel_id: params.channelId,
        thread_ts: params.threadTs,
        chunks_json: "[]",
        error: message,
      });
      return {
        ok: false,
        company: params.company,
        runId: null,
        sessionId: null,
        messageCount: 0,
        error: message,
      };
    }
  },
);
