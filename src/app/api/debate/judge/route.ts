import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, DEFAULT_MODEL, generateTextWithRetry, toHttpStatus } from "@/lib/gemini";

type JudgeBody = {
  topic: string;
  messages: { side: "pro" | "con" | "judge"; content: string }[];
  criteria?: string;
};

const JUDGE_PROMPT = ({ topic, transcript, criteria }: { topic: string; transcript: string; criteria?: string }) => `Act as an impartial debate judge. Score the round and declare a winner.

Topic: ${topic}
Transcript:
${transcript}

Scoring rubric:
${criteria || `
- Clarity & Logic (0-10)
- Evidence & Specificity (0-10)
- Rebuttal Strength (0-10)
- Style & Persuasion (0-10)
`}

Return exactly this JSON (no extra text):
{
  "scores": {
    "pro": {"clarity": n, "evidence": n, "rebuttal": n, "style": n, "total": n},
    "con": {"clarity": n, "evidence": n, "rebuttal": n, "style": n, "total": n}
  },
  "winner": "pro" | "con" | "tie",
  "reasoning": "one short paragraph"
}
`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as JudgeBody;
    const { topic, messages, criteria } = body;
    if (!topic || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Missing required fields: topic, messages[]" }, { status: 400 });
    }

    const transcript = messages
      .map((m) => `[${m.side.toUpperCase()}] ${m.content}`)
      .join("\n\n");

    const ai = getGeminiClient();
    const prompt = JUDGE_PROMPT({ topic, transcript, criteria });
    const { text } = await generateTextWithRetry({ ai, contents: prompt, model: DEFAULT_MODEL, temperature: 0.4 });

    try {
      const jsonStart = text.indexOf("{");
      const jsonEnd = text.lastIndexOf("}");
      const sliced = jsonStart >= 0 && jsonEnd >= 0 ? text.slice(jsonStart, jsonEnd + 1) : text;
      const parsed = JSON.parse(sliced);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json({
        error: "Judge did not return valid JSON",
        raw: text,
      }, { status: 502 });
    }
  } catch (err: unknown) {
    const status = toHttpStatus(err) ?? 503;
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message, overloaded: status === 503 }, { status });
  }
}
