import { App } from "@slack/bolt";
import "dotenv/config";

import { runFundingResearch } from "./src/fundraising-agent.js";
import { formatFundingResearch, splitSlackMessage } from "./src/slack-format.js";

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const socketMode = Boolean(process.env.SLACK_APP_TOKEN?.trim());
const commandName = process.env.SLACK_COMMAND?.trim() || "/funding";

const app = new App({
  token: requireEnv("SLACK_BOT_TOKEN"),
  signingSecret: requireEnv("SLACK_SIGNING_SECRET"),
  socketMode,
  appToken: socketMode ? requireEnv("SLACK_APP_TOKEN") : undefined,
});

app.command(commandName, async ({ ack, client, command, logger, respond }) => {
  await ack();

  const company = command.text.trim();
  if (!company) {
    await respond({
      response_type: "ephemeral",
      text: `Usage: ${commandName} <company name or domain>`,
    });
    return;
  }

  let privateChannelId: string;
  let threadTs: string;
  try {
    const conversation = await client.conversations.open({ users: command.user_id });
    if (!conversation.channel?.id) {
      throw new Error("Slack did not return a private conversation ID.");
    }
    privateChannelId = conversation.channel.id;

    const parent = await client.chat.postMessage({
      channel: privateChannelId,
      text: `I’m researching *${company}* and checking its complete fundraising history with Browserbase Agents. I’ll put the result in this private thread.`,
    });
    if (!parent.ts) throw new Error("Slack did not return a timestamp for the thread parent.");
    threadTs = parent.ts;

    await respond({
      response_type: "ephemeral",
      text: `I started a private funding-research thread with you for *${company}*.`,
    });
  } catch (error) {
    logger.error(error);
    await respond({
      response_type: "ephemeral",
      text: `I couldn’t start a private result thread for *${company}*. Make sure the app has the \`im:write\` permission.`,
    });
    return;
  }

  try {
    const research = await runFundingResearch(company);
    const text = formatFundingResearch(research);

    for (const chunk of splitSlackMessage(text)) {
      await client.chat.postMessage({
        channel: privateChannelId,
        thread_ts: threadTs,
        text: chunk,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(error);
    await client.chat.postMessage({
      channel: privateChannelId,
      thread_ts: threadTs,
      text: `I couldn’t finish the funding research for *${company}*: ${message}`,
    });
  }
});

const port = Number.parseInt(process.env.PORT || "3000", 10);
await app.start(port);

console.log(
  socketMode
    ? `Fundraising bot is running in Slack Socket Mode (${commandName}).`
    : `Fundraising bot is listening on port ${port} (${commandName}).`,
);
