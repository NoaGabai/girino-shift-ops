import "server-only";
import { z } from "zod";
import { generateJson } from "./gemini";
import { runLangflow } from "./langflow";

export type AgentName = "shift" | "sales";

const FLOW_ENV: Record<AgentName, string> = {
  shift: "LANGFLOW_SHIFT_FLOW_ID",
  sales: "LANGFLOW_SALES_FLOW_ID",
};

// Runs an agent. If its Langflow flow is set up, the flow runs it (on Render);
// otherwise we call Gemini directly with the same instructions.
// Either way the answer must pass the Zod schema. Gemini gets one retry
// (the retry sends the schema as text, in case the strict mode was the problem).
export async function runAgent<T extends z.ZodType>(
  name: AgentName,
  prompt: string,
  schema: T,
  input: unknown,
): Promise<{ output: z.infer<T>; via: "langflow" | "gemini" }> {
  const flowId = process.env[FLOW_ENV[name]];
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-2020-12" });

  // If Langflow is down or answers badly, the shift still gets processed by Gemini directly.
  if (flowId && process.env.LANGFLOW_URL) {
    try {
      const text = await runLangflow(flowId, input);
      return { output: schema.parse(JSON.parse(stripFence(text))), via: "langflow" };
    } catch (e) {
      console.warn(`${name} agent: Langflow failed, using Gemini directly`, e);
    }
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await generateJson(prompt, input, jsonSchema, attempt === 0);
      return { output: schema.parse(JSON.parse(stripFence(text))), via: "gemini" };
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`${name} agent failed: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

// Langflow answers sometimes come wrapped in ```json fences.
function stripFence(text: string) {
  const m = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return m ? m[1] : text;
}
