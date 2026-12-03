"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Cpu,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
  Globe,
} from "lucide-react";
import { PROVIDERS, type ModelConfig, type ProviderId } from "@/lib/models";

interface ModelSelectorProps {
  models: ModelConfig[];
  selectedModelId: string;
  providerStatus: Record<ProviderId, boolean>;
  isSyncing: boolean;
  onSelectModel: (model: ModelConfig) => void;
  onSyncModels: () => void;
}

const PROVIDER_ORDER: ProviderId[] = ["gemini", "groq", "openrouter"];

function ProviderIcon({ provider, className }: { provider: ProviderId; className?: string }) {
  if (provider === "gemini") return <Sparkles className={className} />;
  if (provider === "groq") return <Zap className={className} />;
  return <Globe className={className} />;
}

export function ModelSelector({
  models,
  selectedModelId,
  providerStatus,
  isSyncing,
  onSelectModel,
  onSyncModels,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filterProvider, setFilterProvider] = useState<ProviderId | "all">("all");
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? models[0],
    [models, selectedModelId]
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return models.filter((m) => {
      if (filterProvider !== "all" && m.provider !== filterProvider) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        (m.badge?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [models, search, filterProvider]);

  const grouped = useMemo(() => {
    const map: Record<ProviderId, ModelConfig[]> = {
      gemini: [],
      groq: [],
      openrouter: [],
    };
    for (const m of filteredModels) {
      map[m.provider].push(m);
    }
    return map;
  }, [filteredModels]);

  const activeProviderReady = selectedModel ? providerStatus[selectedModel.provider] : false;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-left shadow-xs transition hover:border-slate-300 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 dark:bg-zinc-800">
          {selectedModel ? (
            <ProviderIcon
              provider={selectedModel.provider}
              className={`h-3.5 w-3.5 ${PROVIDERS[selectedModel.provider].accentClass}`}
            />
          ) : (
            <Cpu className="h-3.5 w-3.5 text-slate-500" />
          )}
        </span>
        <div className="flex flex-col leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="max-w-[160px] truncate text-sm font-semibold text-slate-900 sm:max-w-[240px] dark:text-zinc-100">
              {selectedModel?.name ?? "Select Model"}
            </span>
            <span
              title={
                activeProviderReady
                  ? `${PROVIDERS[selectedModel.provider].envKey} configured`
                  : `${PROVIDERS[selectedModel.provider].envKey} not detected in env`
              }
              className={`h-2 w-2 rounded-full ${
                activeProviderReady ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
          </div>
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">
            {selectedModel ? PROVIDERS[selectedModel.provider].label : "Choose a model"}
          </span>
        </div>
        <ChevronDown
          className={`ml-1 h-4 w-4 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[min(92vw,440px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          {/* Search & Sync Header */}
          <div className="border-b border-slate-100 p-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search models (Gemini, GPT-OSS, Qwen, Free...)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-500"
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={onSyncModels}
                disabled={isSyncing}
                title="Discover live free models from OpenRouter, Groq & Gemini"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Sync Free</span>
              </button>
            </div>

            {/* Provider filter tabs */}
            <div className="mt-2.5 flex items-center gap-1">
              {(["all", ...PROVIDER_ORDER] as const).map((tab) => {
                const isActive = filterProvider === tab;
                const label = tab === "all" ? "All" : PROVIDERS[tab].label;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterProvider(tab)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                      isActive
                        ? "bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Model List */}
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {filteredModels.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                No models match &ldquo;{search}&rdquo;.
              </div>
            ) : (
              PROVIDER_ORDER.map((providerId) => {
                const items = grouped[providerId];
                if (items.length === 0) return null;
                const meta = PROVIDERS[providerId];
                const isReady = providerStatus[providerId];

                return (
                  <div key={providerId} className="mb-3 last:mb-0">
                    <div className="sticky top-0 z-10 flex items-center justify-between bg-white/95 px-2.5 py-1.5 backdrop-blur-xs dark:bg-zinc-900/95">
                      <div className="flex items-center gap-1.5">
                        <ProviderIcon
                          provider={providerId}
                          className={`h-3.5 w-3.5 ${meta.accentClass}`}
                        />
                        <span className="text-[11px] font-semibold tracking-wide text-slate-700 uppercase dark:text-zinc-300">
                          {meta.label}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          isReady
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isReady ? "bg-emerald-500" : "bg-amber-400"
                          }`}
                        />
                        {isReady ? `${meta.envKey} ready` : `Add ${meta.envKey}`}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {items.map((model) => {
                        const isSelected = model.id === selectedModelId;
                        return (
                          <button
                            key={`${model.provider}:${model.id}`}
                            type="button"
                            onClick={() => {
                              onSelectModel(model);
                              setOpen(false);
                            }}
                            className={`flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                              isSelected
                                ? "bg-slate-100 dark:bg-zinc-800"
                                : "hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                                  {model.name}
                                </span>
                                {model.badge && (
                                  <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-zinc-700 dark:text-zinc-300">
                                    {model.badge}
                                  </span>
                                )}
                                {model.contextWindow && (
                                  <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                                    {model.contextWindow}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                                {model.description}
                              </p>
                              <span className="mt-0.5 block font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                                {model.id}
                              </span>
                            </div>
                            {isSelected && (
                              <Check className="mt-1 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
