# Browserbase Slack Fundraising Bot

A TypeScript Slack slash command backed by the Browserbase Agents product. Run:

```text
/funding Browserbase
```

The bot immediately acknowledges the command, starts an asynchronous Browserbase Agent run, and posts a private DM thread containing:

- total publicly disclosed funding
- every verified funding round
- all named investors and lead investors
- direct sources and uncertainty notes
- links to the Browserbase Agent run and browser replay

The Agent checks Crunchbase when its public pages are accessible and cross-checks it with primary sources. It does not log in, bypass paywalls, or guess missing funding data. Every run enables Browserbase proxies and Verified Browsers; Verified Browsers require an eligible Browserbase Scale plan.

## 1. Install and configure Browserbase

```bash
npm install
cp .env.example .env
```

Add `BROWSERBASE_API_KEY` and `BROWSERBASE_PROJECT_ID` from [Browserbase settings](https://www.browserbase.com/settings). The project ID is optional when the API key maps to the intended project.

Create or update the reusable fundraising Agent:

```bash
npm run setup:agent
```

This writes `.browserbase-agent.json`, which is ignored by Git. You may instead deploy its printed ID as `BROWSERBASE_AGENT_ID`.

When changing to a different Browserbase API key or account, create a new Agent instead of trying to update the previous account's Agent:

```bash
npm run setup:agent:new
```

Test the Agent without Slack:

```bash
npm run research -- "Browserbase"
```

## 2. Create the Slack app

1. Create an app at [api.slack.com/apps](https://api.slack.com/apps).
2. Under **OAuth & Permissions**, add bot scopes `chat:write` and `im:write`, then install the app to the workspace. The DM scope lets the command acknowledge privately in the source channel, open a private conversation with the requester, and put the complete result in a DM thread.
3. Under **Slash Commands**, create `/funding`.
4. For the simplest local setup, enable **Socket Mode**, create an app-level token with `connections:write`, and add these values to `.env`:

```dotenv
SLACK_BOT_TOKEN=xoxb-...
SLACK_SIGNING_SECRET=...
SLACK_APP_TOKEN=xapp-...
```

With Socket Mode, Slack does not need a public Request URL. For an HTTP deployment, omit `SLACK_APP_TOKEN` and set the slash command Request URL to `https://your-host.example/slack/events`.

## 3. Run

```bash
npm start
```

Then invoke:

```text
/funding <company name or domain>
```

The source channel receives only a requester-visible acknowledgment. Results are posted in a private DM thread with the requester. Long results are split into multiple threaded Slack messages without truncation.

## Commands

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Slack bot |
| `npm run dev` | Start with TypeScript watch mode |
| `npm run setup:agent` | Create/update the reusable Browserbase Agent |
| `npm run setup:agent:new` | Create a new Agent after changing Browserbase accounts |
| `npm run research -- "Company"` | Run research directly from the terminal |
| `npm test` | Run local tests |
| `npm run typecheck` | Type-check the project |

## How it works

Browserbase Agent runs are asynchronous. The Slack handler calls `ack()` first to stay within Slack's three-second acknowledgement window. It then creates an Agent run, polls it through `PENDING` and `RUNNING` until a terminal state, and renders the structured result into Slack.

The Agent returns every verified round and investor it finds. It cites direct URLs and explicitly marks undisclosed or conflicting data rather than silently filling gaps.
