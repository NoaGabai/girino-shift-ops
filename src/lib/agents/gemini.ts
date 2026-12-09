import "server-only";
import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

let client: GoogleGenAI | null = null;
function gemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export const geminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

// Voice note → exact Hebrew transcript. Gemini listens to the audio directly.
export async function transcribe(audio: Buffer, mimeType: string): Promise<string> {
  const res = await gemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: [
      {
        text:
          "Transcribe this voice note from a restaurant shift manager, word for word, in the language spoken (usually Hebrew, with English or Japanese food names). " +
          "Keep filler words. Add light punctuation. Return only the transcript.",
      },
      { inlineData: { mimeType, data: audio.toString("base64") } },
    ],
  });
  const text = res.text?.trim();
  if (!text) throw new Error("Empty transcript");
  return text;
}

// One structured call: instructions + JSON input → JSON that matches the schema.
// strictSchema=false sends the schema as text only (a fallback if the API rejects it).
export async function generateJson(system: string, input: unknown, jsonSchema: object, strictSchema = true): Promise<string> {
  const { $schema: _ignored, ...schema } = jsonSchema as Record<string, unknown>;
  void _ignored;
  const res = await gemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ text: JSON.stringify(input) }],
    config: {
      systemInstruction: strictSchema ? system : `${system}\n\nThe JSON must match this JSON Schema:\n${JSON.stringify(schema)}`,
      responseMimeType: "application/json",
      ...(strictSchema ? { responseJsonSchema: schema } : {}),
      temperature: 0,
    },
  });
  const text = res.text;
  if (!text) throw new Error("Empty answer from Gemini");
  return text;
}
