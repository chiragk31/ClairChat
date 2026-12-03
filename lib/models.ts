export type ProviderId = "gemini" | "groq" | "openrouter";

export interface ModelConfig {
  id: string;
  name: string;
  provider: ProviderId;
  badge?: string;
  description: string;
  contextWindow?: string;
  isFree?: boolean;
  isReasoning?: boolean;
  fallbackIds?: string[];
}

export interface ProviderMeta {
  id: ProviderId;
  label: string;
  envKey: string;
  accentClass: string;
  description: string;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    envKey: "GEMINI_API_KEY",
    accentClass: "text-blue-600 dark:text-blue-400",
    description: "Gemini & Gemma models via Google AI Studio",
  },
  groq: {
    id: "groq",
    label: "Groq Cloud",
    envKey: "GROQ_API_KEY",
    accentClass: "text-orange-600 dark:text-orange-400",
    description: "Ultra-fast LPU inference (Developer Free Tier)",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter Free",
    envKey: "OPENROUTER_API_KEY",
    accentClass: "text-emerald-600 dark:text-emerald-400",
    description: "Zero-cost (:free) open-weight models",
  },
};

export const DEFAULT_MODEL_ID = "gemini-3.8-flash";

export const CURATED_MODELS: ModelConfig[] = [
  // ================= GEMINI API KEY MODELS =================
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    provider: "gemini",
    badge: "Flagship",
    description: "Next-gen flagship intelligence for complex reasoning and coding.",
    contextWindow: "1M+",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash",
    provider: "gemini",
    badge: "Recommended",
    description: "Fast, high-intelligence daily driver for chat, code, and analysis.",
    contextWindow: "1M",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "gemini-3.6-flash",
    name: "Gemini 3.6 Flash",
    provider: "gemini",
    badge: "Fast",
    description: "Balanced speed and reasoning across general tasks.",
    contextWindow: "1M",
    isFree: true,
  },
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash Lite",
    provider: "gemini",
    badge: "Lite",
    description: "Low-latency lightweight multimodal model for quick replies.",
    contextWindow: "1M",
    isFree: true,
  },
  {
    id: "gemini-3.1-flash-lite",
    name: "Gemini 3.1 Flash Lite",
    provider: "gemini",
    badge: "Lite",
    description: "Ultra-fast, high-throughput Gemini 3 lightweight model.",
    contextWindow: "1M",
    isFree: true,
    fallbackIds: ["gemini-3.1-flash-lite-preview"],
  },
  {
    id: "gemini-3-flash",
    name: "Gemini 3 Flash",
    provider: "gemini",
    badge: "Flash",
    description: "Frontier speed with strong reasoning and coding performance.",
    contextWindow: "1M",
    isFree: true,
    fallbackIds: ["gemini-3-flash-preview"],
  },
  {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    provider: "gemini",
    badge: "Lite",
    description: "Proven cost-efficient 2.5 lightweight Gemini model.",
    contextWindow: "1M",
    isFree: true,
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "gemini",
    badge: "Stable",
    description: "Reliable fallback Gemini 2.5 Flash model.",
    contextWindow: "1M",
    isFree: true,
  },
  {
    id: "gemma-4-31b-it",
    name: "Gemma 4 31B",
    provider: "gemini",
    badge: "Open Weights",
    description: "Google's 31B Gemma 4 instruction-tuned open model on Gemini API.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "gemma-4-26b-a4b-it",
    name: "Gemma 4 26B",
    provider: "gemini",
    badge: "Open Weights",
    description: "Efficient MoE Gemma 4 26B (A4B) open model on Gemini API.",
    contextWindow: "128K",
    isFree: true,
  },

  // ================= GROQ API KEY MODELS =================
  {
    id: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B",
    provider: "groq",
    badge: "Reasoning",
    description: "OpenAI's 120B open-weight MoE reasoning model on Groq LPUs.",
    contextWindow: "131K",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "openai/gpt-oss-20b",
    name: "GPT-OSS 20B",
    provider: "groq",
    badge: "Fast",
    description: "Compact 20B open-weight reasoning model with blazing Groq speed.",
    contextWindow: "131K",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "qwen/qwen3.8-27b",
    name: "Qwen 3.8 27B",
    provider: "groq",
    badge: "Preview",
    description: "Alibaba's 27B Qwen 3.8 model for coding, multilingual & reasoning.",
    contextWindow: "131K",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "llama-3.3-70b-versatile",
    name: "Llama 3.3 70B Versatile",
    provider: "groq",
    badge: "Free Tier",
    description: "Meta's reliable 70B versatile production model on Groq.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "llama-3.1-8b-instant",
    name: "Llama 3.1 8B Instant",
    provider: "groq",
    badge: "Instant",
    description: "Sub-second instant responses for lightweight prompts.",
    contextWindow: "131K",
    isFree: true,
  },
  {
    id: "qwen/qwen3-32b",
    name: "Qwen 3 32B",
    provider: "groq",
    badge: "Free Tier",
    description: "Qwen 3 32B hosted on Groq for fast reasoning and multilingual chat.",
    contextWindow: "131K",
    isFree: true,
    isReasoning: true,
  },

  // ================= OPENROUTER FREE MODELS =================
  {
    id: "openrouter/free",
    name: "OpenRouter Free (Auto)",
    provider: "openrouter",
    badge: "Auto Free",
    description: "Automatically routes to a healthy zero-cost OpenRouter model.",
    contextWindow: "Auto",
    isFree: true,
  },
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b:free",
    name: "Nemotron 3 Ultra 550B",
    provider: "openrouter",
    badge: "Free",
    description: "NVIDIA's flagship 550B MoE model via OpenRouter free tier.",
    contextWindow: "128K",
    isFree: true,
    isReasoning: true,
  },
  {
    id: "nvidia/nemotron-3-super-120b-a12b:free",
    name: "Nemotron 3 Super 120B",
    provider: "openrouter",
    badge: "Free",
    description: "NVIDIA's 120B sparse MoE model on OpenRouter free tier.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "google/gemma-4-31b-it:free",
    name: "Gemma 4 31B (OpenRouter)",
    provider: "openrouter",
    badge: "Free",
    description: "Google Gemma 4 31B free endpoint via OpenRouter.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "google/gemma-4-26b-a4b-it:free",
    name: "Gemma 4 26B (OpenRouter)",
    provider: "openrouter",
    badge: "Free",
    description: "Google Gemma 4 26B free endpoint via OpenRouter.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "cohere/north-mini-code:free",
    name: "Cohere North Mini Code",
    provider: "openrouter",
    badge: "Coding Free",
    description: "Agentic coding-focused free model on OpenRouter.",
    contextWindow: "128K",
    isFree: true,
  },
  {
    id: "liquid/lfm-2.5-2.6b:free",
    name: "Liquid LFM 2.5 2.6B",
    provider: "openrouter",
    badge: "Ultra Fast",
    description: "Compact ultra-fast free model on OpenRouter.",
    contextWindow: "32K",
    isFree: true,
  },
];

export function findModel(modelId: string, dynamicModels: ModelConfig[] = []): ModelConfig | undefined {
  return (
    CURATED_MODELS.find((m) => m.id === modelId) ??
    dynamicModels.find((m) => m.id === modelId)
  );
}
