import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, DEFAULT_MODEL, generateTextWithRetry, toHttpStatus } from "@/lib/gemini";

type StartBody = {
  topic: string;
  proName?: string;
  conName?: string;
  style?: string; // e.g., "Oxford-style", "Playful", etc.
};

const OPENING_PROMPT = ({
  topic,
  proName,
  conName,
  style,
}: Required<Pick<StartBody, "topic">> & Omit<StartBody, "topic">) => `You are orchestrating a playful but sharp two-person debate. Generate strong opening statements for both sides.

Topic: ${topic}
Debater A (PRO): ${proName || "Pro"}
Debater B (CON): ${conName || "Con"}
Style: ${style || "Playful, concise, quotable lines, max 120 words each"}

Return exactly in this format:
[PRO]\n<opening for PRO>\n[/PRO]\n[CON]\n<opening for CON>\n[/CON]
`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as StartBody;
    const { topic, proName, conName, style } = body;
    if (!topic || typeof topic !== "string") {
      return NextResponse.json(
        { error: "Missing required field: topic" },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    const prompt = OPENING_PROMPT({ topic, proName, conName, style });
    const { text: fullText } = await generateTextWithRetry({ ai, contents: prompt, model: DEFAULT_MODEL, temperature: 0.9 });

    const proMatch = fullText.match(/\[PRO\]\s*([\s\S]*?)\s*\[\/PRO\]/i);
    const conMatch = fullText.match(/\[CON\]\s*([\s\S]*?)\s*\[\/CON\]/i);

    const pro = proMatch?.[1]?.trim() || fullText.trim();
    const con = conMatch?.[1]?.trim() || "";

    return NextResponse.json({
      proName: proName || "Pro",
      conName: conName || "Con",
      pro,
      con,
      raw: fullText,
    });
  } catch (err: unknown) {
    const status = toHttpStatus(err) ?? 503;
    const message = err instanceof Error ? err.message : "Unknown error";
    const body = { error: message, overloaded: status === 503 };
    return NextResponse.json(body, { status });
  }
}
