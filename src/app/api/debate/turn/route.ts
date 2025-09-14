import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, DEFAULT_MODEL, generateTextWithRetry, toHttpStatus } from "@/lib/gemini";

type TurnBody = {
  topic: string;
  side: "pro" | "con";
  messages: { side: "pro" | "con" | "judge"; content: string }[];
  nudge?: string;
  maxWords?: number;
};

const TURN_PROMPT = ({ topic, side, transcript, nudge, maxWords }: {
  topic: string;
  side: "pro" | "con";
  transcript: string;
  nudge?: string;
  maxWords?: number;
}) => `Continue the debate with a single ${side.toUpperCase()} turn.

Topic: ${topic}
Transcript so far (latest last):
${transcript}

Guidance for this ${side.toUpperCase()} turn:
- Be pointed but playful. Use tight, quotable lines.
- ${maxWords ? `Hard limit: ${maxWords} words.` : "Hard limit: 120 words."}
${nudge ? `- Apply this nudge: ${nudge}` : "- Keep it grounded with at least one concrete example or stat."}

Return exactly this format:
[TURN]\n<the ${side.toUpperCase()} reply>\n[/TURN]
`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as TurnBody;
    const { topic, side, messages, nudge, maxWords } = body;
    if (!topic || !side || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Missing required fields: topic, side, messages[]" },
        { status: 400 }
      );
    }

    const transcript = messages
      .map((m) => `[${m.side.toUpperCase()}] ${m.content}`)
      .join("\n\n");

    const ai = getGeminiClient();
    const prompt = TURN_PROMPT({ topic, side, transcript, nudge, maxWords });
    const { text: fullText } = await generateTextWithRetry({ ai, contents: prompt, model: DEFAULT_MODEL, temperature: 0.9 });
    const match = fullText.match(/\[TURN\]\s*([\s\S]*?)\s*\[\/TURN\]/i);
    const content = match?.[1]?.trim() || fullText.trim();
    return NextResponse.json({ content, raw: fullText });
  } catch (err: unknown) {
    const status = toHttpStatus(err) ?? 503;
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message, overloaded: status === 503 }, { status });
  }
}
