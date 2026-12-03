import { cookies } from "next/headers";
import { connection, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { CURATED_MODELS, type ModelConfig } from "@/lib/models";
import { getProviderApiKey, getProviderStatus } from "@/lib/providers";

async function discoverOpenRouterFreeModels(existingIds: Set<string>): Promise<ModelConfig[]> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list: Array<{
      id?: string;
      name?: string;
      description?: string;
      context_length?: number;
      pricing?: { prompt?: string; completion?: string };
      architecture?: { output_modalities?: string[] };
    }> = Array.isArray(data?.data) ? data.data : [];

    const discovered: ModelConfig[] = [];
    for (const item of list) {
      if (!item.id || existingIds.has(item.id)) continue;
      const isZeroCost =
        item.pricing?.prompt === "0" && item.pricing?.completion === "0";
      const outputsText =
        !item.architecture?.output_modalities ||
        item.architecture.output_modalities.includes("text");
      if (!isZeroCost || !outputsText) continue;

      existingIds.add(item.id);
      const ctxK = item.context_length
        ? `${Math.round(item.context_length / 1000)}K`
        : undefined;
      discovered.push({
        id: item.id,
        name: (item.name || item.id).replace(/\s*\(free\)\s*$/i, ""),
        provider: "openrouter",
        badge: "Free Live",
        description:
          item.description?.slice(0, 110) ||
          "Discovered zero-cost model from OpenRouter catalog.",
        contextWindow: ctxK,
        isFree: true,
      });

      if (discovered.length >= 25) break;
    }
    return discovered;
  } catch {
    return [];
  }
}

async function discoverGroqModels(existingIds: Set<string>): Promise<ModelConfig[]> {
  const apiKey = getProviderApiKey("groq");
  if (!apiKey) return [];
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list: Array<{
      id?: string;
      active?: boolean;
      context_window?: number;
      owned_by?: string;
    }> = Array.isArray(data?.data) ? data.data : [];

    const discovered: ModelConfig[] = [];
    for (const item of list) {
      if (!item.id || item.active === false || existingIds.has(item.id)) continue;
      const lower = item.id.toLowerCase();
      if (
        lower.includes("whisper") ||
        lower.includes("tts") ||
        lower.includes("guard") ||
        lower.includes("orpheus")
      ) {
        continue;
      }

      existingIds.add(item.id);
      discovered.push({
        id: item.id,
        name: item.id,
        provider: "groq",
        badge: "Live",
        description: `Live Groq model (${item.owned_by || "Groq LPU"}).`,
        contextWindow: item.context_window
          ? `${Math.round(item.context_window / 1000)}K`
          : undefined,
        isFree: true,
      });
    }
    return discovered;
  } catch {
    return [];
  }
}

async function discoverGeminiModels(existingIds: Set<string>): Promise<ModelConfig[]> {
  const apiKey = getProviderApiKey("gemini");
  if (!apiKey) return [];
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
      {
        headers: { "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list: Array<{
      name?: string;
      displayName?: string;
      description?: string;
      inputTokenLimit?: number;
      supportedGenerationMethods?: string[];
    }> = Array.isArray(data?.models) ? data.models : [];

    const discovered: ModelConfig[] = [];
    for (const item of list) {
      const id = item.name?.replace(/^models\//, "");
      if (!id || existingIds.has(id)) continue;
      if (!item.supportedGenerationMethods?.includes("generateContent")) continue;
      if (!id.startsWith("gemini-") && !id.startsWith("gemma-")) continue;
      if (id.includes("embedding") || id.includes("imagen") || id.includes("veo")) continue;

      existingIds.add(id);
      discovered.push({
        id,
        name: item.displayName || id,
        provider: "gemini",
        badge: "Live",
        description: item.description?.slice(0, 110) || "Live Gemini API model.",
        contextWindow: item.inputTokenLimit
          ? `${Math.round(item.inputTokenLimit / 1000)}K`
          : undefined,
        isFree: true,
      });
    }
    return discovered;
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  await connection();

  const cookieStore = await cookies();
  const isAuth = await verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!isAuth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const providers = getProviderStatus();
  const shouldSync = request.nextUrl.searchParams.get("sync") === "1";

  if (!shouldSync) {
    return Response.json({
      providers,
      models: CURATED_MODELS,
      synced: false,
    });
  }

  const existingIds = new Set(CURATED_MODELS.map((m) => m.id));
  const [openrouterLive, groqLive, geminiLive] = await Promise.all([
    discoverOpenRouterFreeModels(existingIds),
    discoverGroqModels(existingIds),
    discoverGeminiModels(existingIds),
  ]);

  return Response.json({
    providers,
    models: [...CURATED_MODELS, ...geminiLive, ...groqLive, ...openrouterLive],
    synced: true,
  });
}
