# Browserbase Slack Fundraising Bot

A private Slack fundraising-research workflow powered by Browserbase Agents and Browserbase Functions.

Use the **Research company funding** Slack shortcut, enter a company name or domain, and the app creates a private DM thread containing:

- total publicly disclosed funding
- every verified funding round
- all named investors and lead investors
- direct sources and uncertainty notes
- links to the Browserbase Agent run and browser replay

Every Agent run enables Browserbase proxies and Verified Browsers. The Agent checks public Crunchbase pages when accessible and cross-checks them against primary sources. It never logs in, bypasses paywalls, or invents missing data.

## Hosted architecture

```text
Slack shortcut + form
        |
        v
Slack-hosted Deno function -- fire-and-return --> Browserbase Function
        |                                              |
        | opens private DM thread                      | runs the Verified Agent
        |                                              v
        +<-------------- Slack webhook trigger --------+
                               |
                               v
                    Slack-hosted delivery function
                    posts every result chunk in-thread
```

There is no persistent local server. Slack hosts the interaction layer and secrets; Browserbase Functions hosts the asynchronous worker. The legacy Bolt entrypoint remains available for local `/funding` Socket Mode development, but it is not required by the hosted workflow.

## 1. Install and configure Browserbase

```bash
npm install
cp .env.example .env
```

Add `BROWSERBASE_API_KEY` and `BROWSERBASE_PROJECT_ID` from [Browserbase settings](https://www.browserbase.com/settings), then create or update the reusable Agent:

```bash
npm run setup:agent
```

When switching Browserbase accounts, create a new Agent:

```bash
npm run setup:agent:new
```

## 2. Publish the Browserbase Function

```bash
set -a
source .env
set +a
npm run deploy:function
```

Save the printed Function ID as `FUNDRAISING_FUNCTION_ID`.

## 3. Deploy the Slack workflow app

Authenticate the Slack CLI and deploy:

```bash
slack login
slack deploy
```

Create the two deployed triggers:

```bash
slack trigger create --trigger-def slack/triggers/research_shortcut.ts
slack trigger create --trigger-def slack/triggers/research_callback_webhook.ts
```

Save the callback trigger URL as `FUNDRAISING_CALLBACK_URL`, then configure the Slack-hosted environment:

```bash
slack env add BROWSERBASE_API_KEY "$BROWSERBASE_API_KEY"
slack env add BROWSERBASE_AGENT_ID "$BROWSERBASE_AGENT_ID"
slack env add FUNDRAISING_FUNCTION_ID "$FUNDRAISING_FUNCTION_ID"
slack env add FUNDRAISING_CALLBACK_URL "$FUNDRAISING_CALLBACK_URL"
```

Run **Research company funding** from Slack’s shortcuts menu and enter a company.

## Verification

```bash
npm run typecheck
npm test
deno fmt --check manifest.ts slack
deno check manifest.ts slack/functions/*.ts slack/workflows/*.ts slack/triggers/*.ts
cd browserbase && browse functions publish index.ts --dry-run
```

## Local legacy mode

The existing Bolt app can still be run with the Slack bot, signing-secret, and Socket Mode tokens in `.env`:

```bash
npm start
```

It supports `/funding <company>` and returns the same private threaded result, but stops when the local process stops.

## Security note

Browserbase Functions does not currently provide deployed secret storage. The Slack-hosted function therefore forwards the Browserbase key and Agent ID as invocation parameters, matching the existing Forkable deployment pattern. Use a dedicated Browserbase key for this app and rotate it if invocation access is exposed.
