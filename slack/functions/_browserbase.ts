export interface FunctionInvocation {
  id?: string;
  sessionId?: string;
  status?: string;
  error?: string;
}

export async function invokeFundraisingFunction(
  env: Record<string, string>,
  params: Record<string, unknown>,
): Promise<FunctionInvocation> {
  const functionId = env.FUNDRAISING_FUNCTION_ID;
  if (!functionId) {
    return { error: "FUNDRAISING_FUNCTION_ID is not configured." };
  }
  if (!env.BROWSERBASE_API_KEY) {
    return { error: "BROWSERBASE_API_KEY is not configured." };
  }

  const response = await fetch(
    `https://api.browserbase.com/v1/functions/${functionId}/invoke`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bb-api-key": env.BROWSERBASE_API_KEY,
      },
      body: JSON.stringify({ params }),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      error: data?.error ?? `Browserbase returned HTTP ${response.status}.`,
    };
  }
  return data as FunctionInvocation;
}
