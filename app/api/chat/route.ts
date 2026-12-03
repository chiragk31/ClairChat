import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { CURATED_MODELS, type ProviderId } from "@/lib/models";
import {
  type ChatMessageInput,
  inferProviderFromModelId,
  streamProviderChat,
} from "@/lib/providers";

interface ChatRequestBody {
  modelId?: string;
  provider?: ProviderId;
  messages?: ChatMessageInput[];
  systemPrompt?: string;
  temperature?: number;
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const isAuth = await verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!isAuth) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const modelId = body.modelId?.trim();
  if (!modelId) {
    return Response.json({ error: "modelId is required." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) {
    return Response.json({ error: "At least one message is required." }, { status: 400 });
  }

  const curated = CURATED_MODELS.find((m) => m.id === modelId);
  const provider = curated?.provider ?? body.provider ?? inferProviderFromModelId(modelId);

  if (!provider || !["gemini", "groq", "openrouter"].includes(provider)) {
    return Response.json(
      { error: `Could not determine API provider for model "${modelId}".` },
      { status: 400 }
    );
  }

  const stream = await streamProviderChat({
    provider,
    modelId,
    modelConfig: curated,
    messages,
    systemPrompt: body.systemPrompt,
    temperature: body.temperature,
    origin: request.headers.get("origin") ?? undefined,
    signal: request.signal,
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
