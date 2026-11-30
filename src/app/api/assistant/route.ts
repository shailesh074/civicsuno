import { connection } from "next/server";
import { AiError, geminiConfigured, runGeminiEngine } from "@/lib/ai";
import { runDemoEngine } from "@/lib/complaint-engine";
import { AssistantRequestSchema } from "@/lib/schemas";
import type { AssistantRequest } from "@/types/complaint";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = AssistantRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid assistant request" }, { status: 400 });
  const req = parsed.data as AssistantRequest;

  if (!geminiConfigured()) {
    return Response.json(runDemoEngine(req, "demo", null));
  }

  try {
    return Response.json(await runGeminiEngine(req));
  } catch (e) {
    const kind = e instanceof AiError ? e.kind : "failed";
    console.error("[assistant] Gemini failed, using rule-based fallback:", kind, e instanceof Error ? e.message : e);
    const notice =
      kind === "rate_limited"
        ? "The AI service is busy (rate limit). This reply came from CivicSuno's rule-based engine."
        : "The AI service could not be used for this reply. It came from CivicSuno's rule-based engine.";
    return Response.json(runDemoEngine(req, "demo_fallback", notice));
  }
}

export async function GET() {
  await connection(); // read env at request time, never at build time
  return Response.json({ engine: geminiConfigured() ? "gemini" : "demo" });
}
