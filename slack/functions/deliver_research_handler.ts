import { SlackFunction } from "deno-slack-sdk/mod.ts";

import { DeliverResearchFunction } from "./deliver_research.ts";

export default SlackFunction(
  DeliverResearchFunction,
  async ({ inputs, client }) => {
    if (inputs.error) {
      await client.chat.postMessage({
        channel: inputs.channel_id,
        thread_ts: inputs.thread_ts,
        text: `I couldn’t finish the fundraising research: ${inputs.error}`,
      });
      return { outputs: {} };
    }

    let chunks: unknown;
    try {
      chunks = JSON.parse(inputs.chunks_json);
    } catch {
      chunks = null;
    }
    if (
      !Array.isArray(chunks) ||
      chunks.some((chunk) => typeof chunk !== "string")
    ) {
      return {
        outputs: {},
        error: "Browserbase returned an invalid Slack message payload.",
      };
    }

    for (const chunk of chunks) {
      await client.chat.postMessage({
        channel: inputs.channel_id,
        thread_ts: inputs.thread_ts,
        text: chunk,
      });
    }
    return { outputs: {} };
  },
);
