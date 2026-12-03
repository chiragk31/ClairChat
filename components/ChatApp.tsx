"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  KeyRound,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Sun,
  Trash2,
  X,
  Zap,
  Globe,
  AlertCircle,
} from "lucide-react";
import {
  CURATED_MODELS,
  DEFAULT_MODEL_ID,
  PROVIDERS,
  type ModelConfig,
  type ProviderId,
} from "@/lib/models";
import type { StreamEvent } from "@/lib/providers";
import { MarkdownRenderer, extractThinkBlocks } from "./MarkdownRenderer";
import { ModelSelector } from "./ModelSelector";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  modelId?: string;
  provider?: ProviderId;
  error?: string;
  createdAt: number;
}

interface Conversation {
  id: string;
  title: string;
  modelId: string;
  messages: ChatMessage[];
  updatedAt: number;
}

type ThemeMode = "light" | "dark";

const STORAGE_CHATS_KEY = "clairz-chats-v1";
const STORAGE_THEME_KEY = "clairz-theme";
const STORAGE_MODEL_KEY = "clairz-selected-model";
const STORAGE_SYSTEM_KEY = "clairz-system-prompt";
const STORAGE_TEMP_KEY = "clairz-temperature";

const QUICK_FAVORITES = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemma-4-31b-it",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "openrouter/free",
];

const STARTER_PROMPTS = [
  {
    title: "Write clean TypeScript code",
    prompt:
      "Write a clean, well-typed rate limiter utility in TypeScript with sliding window support and explain how it works.",
  },
  {
    title: "Explain complex topics simply",
    prompt:
      "Explain how Mixture-of-Experts (MoE) LLMs work compared to dense models, using simple analogies.",
  },
  {
    title: "Debug & optimize SQL",
    prompt:
      "What are the top 5 ways to speed up slow PostgreSQL queries on tables with millions of rows?",
  },
  {
    title: "Brainstorm app ideas",
    prompt:
      "Give me 5 practical micro-SaaS ideas I can build solo with Next.js and free-tier AI APIs.",
  },
];

function createId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function nowMs(): number {
  return Date.now();
}

const THEME_CHANGE_EVENT = "clairz-theme-change";

function subscribeTheme(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  try {
    return localStorage.getItem(STORAGE_THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

function makeConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New Chat";
  return cleaned.length > 42 ? `${cleaned.slice(0, 42)}...` : cleaned;
}

function AssistantMessageItem({
  msg,
  isStreaming,
  models,
  onRegenerate,
  canRegenerate,
}: {
  msg: ChatMessage;
  isStreaming: boolean;
  models: ModelConfig[];
  onRegenerate: () => void;
  canRegenerate: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showThinking, setShowThinking] = useState(false);

  const modelInfo = models.find((m) => m.id === msg.modelId);
  const { inlineReasoning, visibleContent } = extractThinkBlocks(msg.content);
  const fullReasoning = [msg.reasoning, inlineReasoning].filter(Boolean).join("\n\n").trim();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(visibleContent || msg.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="group flex gap-3.5 py-4">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white shadow-2xs dark:border-zinc-700 dark:bg-zinc-900">
        {msg.provider === "groq" ? (
          <Zap className="h-4 w-4 text-orange-500" />
        ) : msg.provider === "openrouter" ? (
          <Globe className="h-4 w-4 text-emerald-500" />
        ) : (
          <Sparkles className="h-4 w-4 text-blue-500" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
            {modelInfo?.name ?? msg.modelId ?? "Assistant"}
          </span>
          {msg.provider && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">
              {PROVIDERS[msg.provider].label}
            </span>
          )}
        </div>

        {/* Optional reasoning/thinking accordion */}
        {fullReasoning && (
          <div className="mb-2.5">
            <button
              type="button"
              onClick={() => setShowThinking((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {showThinking ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>{isStreaming && !visibleContent ? "Thinking..." : "Thought process"}</span>
            </button>
            {showThinking && (
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                {fullReasoning}
              </div>
            )}
          </div>
        )}

        {/* Main response content */}
        {visibleContent ? (
          <MarkdownRenderer content={visibleContent} />
        ) : isStreaming && !msg.error ? (
          <div className="flex items-center gap-1.5 py-2 text-sm text-slate-500 dark:text-zinc-400">
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
          </div>
        ) : null}

        {/* Error banner */}
        {msg.error && (
          <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">Request failed</p>
              <p className="leading-relaxed opacity-90">{msg.error}</p>
            </div>
          </div>
        )}

        {/* Message actions */}
        {!isStreaming && (visibleContent || msg.error) && (
          <div className="mt-2 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            {visibleContent && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
            {canRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatApp() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [models, setModels] = useState<ModelConfig[]>(CURATED_MODELS);
  const [providerStatus, setProviderStatus] = useState<Record<ProviderId, boolean>>({
    gemini: false,
    groq: false,
    openrouter: false,
  });
  const [isSyncingModels, setIsSyncingModels] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>(DEFAULT_MODEL_ID);
  const [chatSearch, setChatSearch] = useState("");

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful, accurate, and concise AI assistant."
  );
  const [temperature, setTemperature] = useState(0.7);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hydratedRef = useRef(false);

  // Sync theme class onto <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // Hydrate persisted state from localStorage asynchronously after mount
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const savedModel = localStorage.getItem(STORAGE_MODEL_KEY);
        if (savedModel) setSelectedModelId(savedModel);

        const savedSys = localStorage.getItem(STORAGE_SYSTEM_KEY);
        if (savedSys !== null) setSystemPrompt(savedSys);

        const savedTemp = localStorage.getItem(STORAGE_TEMP_KEY);
        if (savedTemp) {
          const parsed = parseFloat(savedTemp);
          if (!Number.isNaN(parsed)) setTemperature(parsed);
        }

        const savedChats = localStorage.getItem(STORAGE_CHATS_KEY);
        if (savedChats) {
          const parsed = JSON.parse(savedChats) as Conversation[];
          if (Array.isArray(parsed)) {
            setConversations(parsed);
            if (parsed.length > 0) setActiveChatId(parsed[0].id);
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        hydratedRef.current = true;
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist chats after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_CHATS_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore quota errors
    }
  }, [conversations]);

  // Fetch initial env key status and model list
  useEffect(() => {
    let cancelled = false;
    fetch("/api/models")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            providers?: Record<ProviderId, boolean>;
            models?: ModelConfig[];
          } | null
        ) => {
          if (cancelled || !data) return;
          if (data.providers) setProviderStatus(data.providers);
          if (Array.isArray(data.models) && data.models.length > 0) {
            setModels(data.models);
          }
        }
      )
      .catch(() => {
        // Keep curated models on transient network error
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSyncModels = async () => {
    setIsSyncingModels(true);
    try {
      const res = await fetch("/api/models?sync=1");
      if (!res.ok) return;
      const data = (await res.json()) as {
        providers?: Record<ProviderId, boolean>;
        models?: ModelConfig[];
      };
      if (data.providers) setProviderStatus(data.providers);
      if (Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
      }
    } catch {
      // Keep current models on transient network error
    } finally {
      setIsSyncingModels(false);
    }
  };

  const toggleTheme = () => {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    try {
      localStorage.setItem(STORAGE_THEME_KEY, next);
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    } catch {
      // Ignore
    }
  };

  const handleLogout = async () => {
    if (isStreaming) abortRef.current?.abort();
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });
    } catch {
      // Fall back to GET logout redirect below
    }
    window.location.replace("/api/auth/logout");
  };

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChatId) ?? null,
    [conversations, activeChatId]
  );

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? models[0],
    [models, selectedModelId]
  );

  const handleSelectModel = (model: ModelConfig) => {
    setSelectedModelId(model.id);
    try {
      localStorage.setItem(STORAGE_MODEL_KEY, model.id);
    } catch {
      // Ignore
    }
    if (activeChatId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeChatId ? { ...c, modelId: model.id } : c))
      );
    }
  };

  const handleNewChat = () => {
    if (isStreaming) abortRef.current?.abort();
    setActiveChatId(null);
    setMobileDrawerOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSelectChat = (chat: Conversation) => {
    if (isStreaming) abortRef.current?.abort();
    setActiveChatId(chat.id);
    setSelectedModelId(chat.modelId);
    setMobileDrawerOpen(false);
  };

  const handleDeleteChat = (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== chatId);
      if (activeChatId === chatId) {
        setActiveChatId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  // Auto-scroll when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isStreaming]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const runStream = async (
    chatId: string,
    historyForRequest: Array<{ role: "user" | "assistant"; content: string }>,
    assistantMsgId: string,
    modelToUse: ModelConfig
  ) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setStreamingMsgId(assistantMsgId);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId: modelToUse.id,
          provider: modelToUse.provider,
          messages: historyForRequest,
          systemPrompt,
          temperature,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorMsg = `HTTP ${response.status}`;
        try {
          const json = await response.json();
          if (json?.error) errorMsg = json.error;
        } catch {
          // ignore
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, error: errorMsg } : m
                  ),
                }
              : c
          )
        );
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) return;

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
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;

          try {
            const event = JSON.parse(payload) as StreamEvent;
            if (event.type === "delta" && event.text) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === chatId
                    ? {
                        ...c,
                        updatedAt: nowMs(),
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, content: m.content + event.text }
                            : m
                        ),
                      }
                    : c
                )
              );
            } else if (event.type === "reasoning" && event.text) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === chatId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId
                            ? { ...m, reasoning: (m.reasoning ?? "") + event.text }
                            : m
                        ),
                      }
                    : c
                )
              );
            } else if (event.type === "error" && event.error) {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === chatId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, error: event.error } : m
                        ),
                      }
                    : c
                )
              );
            }
          } catch {
            // ignore malformed line
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        const message = err instanceof Error ? err.message : "Network error occurred.";
        setConversations((prev) =>
          prev.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, error: message } : m
                  ),
                }
              : c
          )
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingMsgId(null);
      abortRef.current = null;
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isStreaming || !selectedModel) return;

    if (!overrideText) setInput("");

    const userMsg: ChatMessage = {
      id: createId(),
      role: "user",
      content: text,
      createdAt: nowMs(),
    };

    const assistantMsg: ChatMessage = {
      id: createId(),
      role: "assistant",
      content: "",
      reasoning: "",
      modelId: selectedModel.id,
      provider: selectedModel.provider,
      createdAt: nowMs(),
    };

    let targetChatId = activeChatId;
    let historyForRequest: Array<{ role: "user" | "assistant"; content: string }> = [];

    if (!targetChatId || !activeConversation) {
      targetChatId = createId();
      const newChat: Conversation = {
        id: targetChatId,
        title: makeConversationTitle(text),
        modelId: selectedModel.id,
        messages: [userMsg, assistantMsg],
        updatedAt: nowMs(),
      };
      setConversations((prev) => [newChat, ...prev]);
      setActiveChatId(targetChatId);
      historyForRequest = [{ role: "user", content: text }];
    } else {
      historyForRequest = [
        ...activeConversation.messages
          .filter((m) => !m.error && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: text },
      ];

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? {
                ...c,
                title: c.messages.length === 0 ? makeConversationTitle(text) : c.title,
                modelId: selectedModel.id,
                updatedAt: nowMs(),
                messages: [...c.messages, userMsg, assistantMsg],
              }
            : c
        )
      );
    }

    await runStream(targetChatId, historyForRequest, assistantMsg.id, selectedModel);
  };

  const handleRegenerate = async () => {
    if (!activeConversation || isStreaming || !selectedModel) return;
    const msgs = activeConversation.messages;
    const lastIdx = msgs.length - 1;
    if (lastIdx < 0 || msgs[lastIdx].role !== "assistant") return;

    const historyBeforeAssistant = msgs
      .slice(0, lastIdx)
      .filter((m) => !m.error && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    if (historyBeforeAssistant.length === 0) return;

    const refreshedId = createId();
    const freshAssistant: ChatMessage = {
      id: refreshedId,
      role: "assistant",
      content: "",
      reasoning: "",
      modelId: selectedModel.id,
      provider: selectedModel.provider,
      createdAt: nowMs(),
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              modelId: selectedModel.id,
              updatedAt: nowMs(),
              messages: [...msgs.slice(0, lastIdx), freshAssistant],
            }
          : c
      )
    );

    await runStream(
      activeConversation.id,
      historyBeforeAssistant,
      refreshedId,
      selectedModel
    );
  };

  const filteredConversations = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, chatSearch]);

  const anyKeyConfigured =
    providerStatus.gemini || providerStatus.groq || providerStatus.openrouter;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-50/90 text-slate-800 dark:bg-[#13161b] dark:text-zinc-200">
      {/* Brand + New Chat */}
      <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-zinc-900">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
              clair
            </p>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400">
              Gemini • Groq • OpenRouter
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 md:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 py-2">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-2xs transition hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          <span>New chat</span>
        </button>

        {conversations.length > 3 && (
          <input
            type="text"
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
            placeholder="Search chats..."
            className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:placeholder:text-zinc-500"
          />
        )}
      </div>

      {/* Chat History */}
      <div className="flex-1 space-y-1 overflow-y-auto px-2.5 py-1">
        {filteredConversations.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-400 dark:text-zinc-500">
            No conversations yet. Start chatting below!
          </div>
        ) : (
          filteredConversations.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectChat(chat)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSelectChat(chat);
                }}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                  isActive
                    ? "bg-slate-200/80 font-medium text-slate-950 dark:bg-zinc-800 dark:text-white"
                    : "text-slate-600 hover:bg-slate-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/50"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  <span className="truncate">{chat.title}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(e, chat.id)}
                  title="Delete chat"
                  className="rounded-md p-1 opacity-0 transition group-hover:opacity-100 hover:bg-slate-300/60 hover:text-red-600 dark:hover:bg-zinc-700 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Controls: Env Status, Theme, Settings */}
      <div className="space-y-2 border-t border-slate-200/80 p-3 dark:border-zinc-800">
        <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Environment Keys</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            {(["gemini", "groq", "openrouter"] as const).map((pid) => {
              const ready = providerStatus[pid];
              const shortLabel =
                pid === "gemini" ? "Gemini" : pid === "groq" ? "Groq" : "OpenRouter";
              return (
                <div
                  key={pid}
                  className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 font-medium ${
                    ready
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ready ? "bg-emerald-500" : "bg-amber-400"
                    }`}
                  />
                  <span>{shortLabel}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {theme === "light" ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span>Dark theme</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>White theme</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="System prompt & temperature"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Settings2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout (delete session)"
            aria-label="Logout"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-red-50 hover:text-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-slate-900 dark:bg-[#0d0f12] dark:text-zinc-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200/80 transition-all duration-200 md:block dark:border-zinc-800 ${
          sidebarOpen ? "w-68" : "w-0 overflow-hidden border-r-0"
        }`}
      >
        <div className="h-full w-68">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-slate-200 shadow-2xl dark:border-zinc-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-3 backdrop-blur-md sm:px-4 dark:border-zinc-800/90 dark:bg-[#0d0f12]/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileDrawerOpen(true);
                } else {
                  setSidebarOpen((v) => !v);
                }
              }}
              aria-label="Toggle sidebar"
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <ModelSelector
              models={models}
              selectedModelId={selectedModelId}
              providerStatus={providerStatus}
              isSyncing={isSyncingModels}
              onSelectModel={handleSelectModel}
              onSyncModels={handleSyncModels}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              title="New Chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>

            {/* Quick Light / Dark Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "light" ? "Switch to Dark Theme" : "Switch to White Theme"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {theme === "light" ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">White</span>
                </>
              )}
            </button>

            {/* Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              title="Logout (deletes session cookie)"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-red-900/60 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Chat Scroll Area */}
        <main className="flex-1 overflow-y-auto">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 py-10">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-500 to-emerald-500 text-white shadow-md">
                <Sparkles className="h-6 w-6" />
              </div>
              <h1 className="text-center text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                How can I help you today?
              </h1>
              <p className="mt-2 max-w-lg text-center text-sm text-slate-500 dark:text-zinc-400">
                Select any model above — clair automatically routes your prompt using{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {selectedModel ? PROVIDERS[selectedModel.provider].envKey : "API_KEY"}
                </code>
                .
              </p>

              {!anyKeyConfigured && (
                <div className="mt-4 max-w-lg rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-center text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                  No API keys detected yet. Add{" "}
                  <code className="font-mono font-semibold">GEMINI_API_KEY</code>,{" "}
                  <code className="font-mono font-semibold">GROQ_API_KEY</code>, or{" "}
                  <code className="font-mono font-semibold">OPENROUTER_API_KEY</code> to{" "}
                  <code className="font-mono font-semibold">.env.local</code> and restart{" "}
                  <code className="font-mono">npm run dev</code>.
                </div>
              )}

              {/* Quick model pills */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {QUICK_FAVORITES.map((favId) => {
                  const m = models.find((item) => item.id === favId);
                  if (!m) return null;
                  const active = m.id === selectedModelId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectModel(m)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <span>{m.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Starter prompts */}
              <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className="rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50/80 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    <p className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                      {item.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-zinc-400">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl px-4 py-6">
              {activeConversation.messages.map((msg, index) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end py-3">
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-slate-100 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-slate-900 dark:bg-zinc-800 dark:text-zinc-100">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const isLastMessage = index === activeConversation.messages.length - 1;
                return (
                  <AssistantMessageItem
                    key={msg.id}
                    msg={msg}
                    isStreaming={isStreaming && streamingMsgId === msg.id}
                    models={models}
                    canRegenerate={isLastMessage && !isStreaming}
                    onRegenerate={handleRegenerate}
                  />
                );
              })}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 bg-gradient-to-t from-white via-white to-white/80 px-4 pt-2 pb-4 dark:from-[#0d0f12] dark:via-[#0d0f12] dark:to-[#0d0f12]/80">
          <div className="mx-auto max-w-3xl">
            <div className="relative flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm transition focus-within:border-slate-400 focus-within:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:focus-within:border-zinc-600">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={`Message ${selectedModel?.name ?? "AI"}...`}
                className="max-h-44 w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />

              <div className="flex items-center justify-between px-3 pb-2.5">
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                  {selectedModel && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          providerStatus[selectedModel.provider]
                            ? "bg-emerald-500"
                            : "bg-amber-400"
                        }`}
                      />
                      {PROVIDERS[selectedModel.provider].label} •{" "}
                      <span className="font-mono">{selectedModel.id}</span>
                    </span>
                  )}
                </div>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-medium text-white transition hover:bg-slate-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-zinc-500">
              Press Enter to send • Shift + Enter for new line • Keys stay server-side in{" "}
              <code className="font-mono">.env.local</code>
            </p>
          </div>
        </footer>
      </div>

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Chat Settings
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  System Prompt
                </label>
                <textarea
                  rows={3}
                  value={systemPrompt}
                  onChange={(e) => {
                    setSystemPrompt(e.target.value);
                    try {
                      localStorage.setItem(STORAGE_SYSTEM_KEY, e.target.value);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="font-medium text-slate-700 dark:text-zinc-300">
                    Temperature
                  </label>
                  <span className="font-mono text-slate-500 dark:text-zinc-400">
                    {temperature.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setTemperature(val);
                    try {
                      localStorage.setItem(STORAGE_TEMP_KEY, String(val));
                    } catch {
                      // Ignore
                    }
                  }}
                  className="w-full accent-slate-900 dark:accent-white"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
