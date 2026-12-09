import "server-only";

// Runs one agent flow on our Langflow server (Render) and returns its text answer.
export async function runLangflow(flowId: string, input: unknown): Promise<string> {
  const base = process.env.LANGFLOW_URL!.replace(/\/$/, "");
  const res = await fetch(`${base}/api/v1/run/${flowId}?stream=false`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.LANGFLOW_API_KEY ? { "x-api-key": process.env.LANGFLOW_API_KEY } : {}),
    },
    body: JSON.stringify({
      input_value: JSON.stringify(input),
      input_type: "chat",
      output_type: "chat",
      session_id: crypto.randomUUID(),
    }),
    signal: AbortSignal.timeout(50_000),
  });
  if (!res.ok) throw new Error(`Langflow ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text: unknown = data?.outputs?.[0]?.outputs?.[0]?.results?.message?.text;
  if (typeof text !== "string" || !text) throw new Error("Langflow returned no message");
  return text;
}
