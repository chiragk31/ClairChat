import { CURATED_MODELS, type ModelConfig, type ProviderId } from "./models";

export interface ChatMessageInput {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface StreamEvent {
  type: "delta" | "reasoning" | "meta" | "error" | "done";
  text?: string;
  error?: string;
  resolvedModel?: string;
}

export function getProviderApiKey(provider: ProviderId): string | undefined {
  switch (provider) {
    case "gemini":
      return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined;
    case "groq":
      return process.env.GROQ_API_KEY?.trim() || undefined;
    case "openrouter":
      return process.env.OPENROUTER_API_KEY?.trim() || undefined;
  }
}

export function getProviderStatus(): Record<ProviderId, boolean> {
  return {
    gemini: Boolean(getProviderApiKey("gemini")),
    groq: Boolean(getProviderApiKey("groq")),
    openrouter: Boolean(getProviderApiKey("openrouter")),
  };
}

export function inferProviderFromModelId(modelId: string): ProviderId | undefined {
  const curated = CURATED_MODELS.find((m) => m.id === modelId);
  if (curated) return curated.provider;
  if (modelId.startsWith("gemini-") || modelId.startsWith("gemma-")) return "gemini";
  if (modelId.endsWith(":free") || modelId === "openrouter/free") return "openrouter";
  return undefined;
}

function encodeSSE(event: StreamEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

async function parseOpenAIStyleStream(
  response: Response,
  controller: ReadableStreamDefaultController<Uint8Array>,
  resolvedModel: string
) {
  controller.enqueue(encodeSSE({ type: "meta", resolvedModel }));
  const reader = response.body?.getReader();
  if (!reader) {
    controller.enqueue(encodeSSE({ type: "error", error: "Upstream response had no body." }));
    controller.enqueue(encodeSSE({ type: "done" }));
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") {
        controller.enqueue(encodeSSE({ type: "done" }));
        return;
      }

      try {
        const parsed = JSON.parse(payload);
        if (parsed?.error?.message) {
          controller.enqueue(encodeSSE({ type: "error", error: parsed.error.message }));
          controller.enqueue(encodeSSE({ type: "done" }));
          return;
        }
        const delta = parsed?.choices?.[0]?.delta;
        if (!delta) continue;

        const reasoning = delta.reasoning_content ?? delta.reasoning;
        if (typeof reasoning === "string" && reasoning.length > 0) {
          controller.enqueue(encodeSSE({ type: "reasoning", text: reasoning }));
        }
        if (typeof delta.content === "string" && delta.content.length > 0) {
          controller.enqueue(encodeSSE({ type: "delta", text: delta.content }));
        }
      } catch {
        // Ignore partial or malformed keep-alive SSE chunks
      }
    }
  }

  controller.enqueue(encodeSSE({ type: "done" }));
}

async function parseGeminiStream(
  response: Response,
  controller: ReadableStreamDefaultController<Uint8Array>,
  resolvedModel: string
) {
  controller.enqueue(encodeSSE({ type: "meta", resolvedModel }));
  const reader = response.body?.getReader();
  if (!reader) {
    controller.enqueue(encodeSSE({ type: "error", error: "Gemini response had no body." }));
    controller.enqueue(encodeSSE({ type: "done" }));
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;

      try {
        const parsed = JSON.parse(payload);
        if (parsed?.error?.message) {
          controller.enqueue(encodeSSE({ type: "error", error: parsed.error.message }));
          controller.enqueue(encodeSSE({ type: "done" }));
          return;
        }

        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (!Array.isArray(parts)) continue;

        for (const part of parts) {
          if (typeof part?.text !== "string" || part.text.length === 0) continue;
          if (part.thought) {
            controller.enqueue(encodeSSE({ type: "reasoning", text: part.text }));
          } else {
            controller.enqueue(encodeSSE({ type: "delta", text: part.text }));
          }
        }
      } catch {
        // Ignore incomplete SSE chunks
      }
    }
  }

  controller.enqueue(encodeSSE({ type: "done" }));
}

async function extractUpstreamError(response: Response): Promise<string> {
  const statusPrefix = `HTTP ${response.status}`;
  try {
    const text = await response.text();
    if (!text) return statusPrefix;
    const json = JSON.parse(text);
    const msg =
      json?.error?.message ||
      json?.message ||
      (typeof json?.error === "string" ? json.error : undefined);
    return msg ? `${statusPrefix}: ${msg}` : `${statusPrefix}: ${text.slice(0, 300)}`;
  } catch {
    return statusPrefix;
  }
}

export async function streamProviderChat(params: {
  provider: ProviderId;
  modelId: string;
  modelConfig?: ModelConfig;
  messages: ChatMessageInput[];
  systemPrompt?: string;
  temperature?: number;
  origin?: string;
  signal?: AbortSignal;
}): Promise<ReadableStream<Uint8Array>> {
  const { provider, modelId, modelConfig, messages, systemPrompt, temperature, origin, signal } =
    params;

  const apiKey = getProviderApiKey(provider);
  if (!apiKey) {
    const envVar =
      provider === "gemini"
        ? "GEMINI_API_KEY"
        : provider === "groq"
          ? "GROQ_API_KEY"
          : "OPENROUTER_API_KEY";
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encodeSSE({
            type: "error",
            error: `Missing ${envVar} in environment variables. Add it to .env.local and restart the dev server.`,
          })
        );
        controller.enqueue(encodeSSE({ type: "done" }));
        controller.close();
      },
    });
  }

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (provider === "gemini") {
          const candidates = [modelId, ...(modelConfig?.fallbackIds ?? [])];
          let response: Response | null = null;
          let activeModelId = modelId;

          const cleanSystem = systemPrompt?.trim();
          const isGemma = modelId.startsWith("gemma-");

          const contents = messages
            .filter((m) => m.role !== "system" && m.content.trim().length > 0)
            .map((m, idx) => {
              let text = m.content;
              if (isGemma && cleanSystem && idx === 0 && m.role === "user") {
                text = `${cleanSystem}\n\n${text}`;
              }
              return {
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text }],
              };
            });

          const body: Record<string, unknown> = {
            contents,
            generationConfig: {
              temperature: temperature ?? 0.7,
            },
          };

          if (cleanSystem && !isGemma) {
            body.systemInstruction = {
              parts: [{ text: cleanSystem }],
            };
          }

          for (const candidate of candidates) {
            activeModelId = candidate;
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              candidate
            )}:streamGenerateContent?alt=sse`;

            const res = await fetch(url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify(body),
              signal,
            });

            if (res.status === 404 && candidate !== candidates[candidates.length - 1]) {
              continue;
            }
            response = res;
            break;
          }

          if (!response || !response.ok) {
            const errMsg = response
              ? await extractUpstreamError(response)
              : "Failed to reach Gemini API.";
            controller.enqueue(encodeSSE({ type: "error", error: errMsg }));
            controller.enqueue(encodeSSE({ type: "done" }));
            controller.close();
            return;
          }

          await parseGeminiStream(response, controller, activeModelId);
          controller.close();
          return;
        }

        // Groq & OpenRouter (OpenAI-compatible Chat Completions)
        const endpoint =
          provider === "groq"
            ? "https://api.groq.com/openai/v1/chat/completions"
            : "https://openrouter.ai/api/v1/chat/completions";

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        };

        if (provider === "openrouter") {
          headers["HTTP-Referer"] = origin || "http://localhost:3000";
          headers["X-Title"] = "clair";
        }

        const formattedMessages: ChatMessageInput[] = [];
        if (systemPrompt?.trim()) {
          formattedMessages.push({ role: "system", content: systemPrompt.trim() });
        }
        for (const msg of messages) {
          if (msg.role === "system") continue;
          formattedMessages.push({ role: msg.role, content: msg.content });
        }

        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: modelId,
            messages: formattedMessages,
            stream: true,
            temperature: temperature ?? 0.7,
          }),
          signal,
        });

        if (!res.ok) {
          const errMsg = await extractUpstreamError(res);
          controller.enqueue(encodeSSE({ type: "error", error: errMsg }));
          controller.enqueue(encodeSSE({ type: "done" }));
          controller.close();
          return;
        }

        await parseOpenAIStyleStream(res, controller, modelId);
        controller.close();
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          controller.enqueue(encodeSSE({ type: "done" }));
          controller.close();
          return;
        }
        const message = err instanceof Error ? err.message : "Unexpected streaming error.";
        controller.enqueue(encodeSSE({ type: "error", error: message }));
        controller.enqueue(encodeSSE({ type: "done" }));
        controller.close();
      }
    },
  });
}
