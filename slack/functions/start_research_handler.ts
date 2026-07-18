import { SlackFunction } from "deno-slack-sdk/mod.ts";

import { invokeFundraisingFunction } from "./_browserbase.ts";
import { StartResearchFunction } from "./start_research.ts";

export default SlackFunction(
  StartResearchFunction,
  async ({ inputs, env, client }) => {
    const company = inputs.company.trim();
    if (!company) {
      return {
        outputs: { started: false },
        error: "Enter a company name or domain.",
      };
    }

    const conversation = await client.conversations.open({
      users: inputs.slack_user_id,
    });
    const channelId = conversation.channel?.id;
    if (!channelId) {
      return {
        outputs: { started: false },
        error: "Slack did not return a private conversation.",
      };
    }

    const parent = await client.chat.postMessage({
      channel: channelId,
      text:
        `I’m researching *${company}* and checking its complete fundraising history with a Verified Browserbase Agent. I’ll put the result in this private thread.`,
    });
    if (!parent.ts) {
      return {
        outputs: { started: false },
        error: "Slack did not return a thread timestamp.",
      };
    }

    const invocation = await invokeFundraisingFunction(env, {
      company,
      browserbaseApiKey: env.BROWSERBASE_API_KEY,
      agentId: env.BROWSERBASE_AGENT_ID,
      callbackUrl: env.FUNDRAISING_CALLBACK_URL,
      channelId,
      threadTs: parent.ts,
    });

    if (invocation.error) {
      await client.chat.postMessage({
        channel: channelId,
        thread_ts: parent.ts,
        text:
          `I couldn’t start the fundraising research for *${company}*: ${invocation.error}`,
      });
      return { outputs: { started: false } };
    }

    return { outputs: { started: true } };
  },
);
