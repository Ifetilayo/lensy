import type { LlmConfig, ProviderName } from "./config.js";

interface CostEstimate {
  totalDirectories: number;
  totalTokensEstimate: number;
  estimatedCost: string;
  isFree: boolean;
}

/**
 * Approximate pricing per 1K tokens (input).
 * These are rough defaults — users can override via config.
 * NOT hardcoded per model; just a reasonable fallback per provider.
 */
const DEFAULT_INPUT_COST_PER_1K: Record<ProviderName, number> = {
  ollama: 0,
  openai: 0.00015,   // gpt-4o-mini tier
  anthropic: 0.0008, // claude-haiku tier
  google: 0.0001,    // gemini-flash tier
};

const DEFAULT_OUTPUT_COST_PER_1K: Record<ProviderName, number> = {
  ollama: 0,
  openai: 0.0006,
  anthropic: 0.004,
  google: 0.0004,
};

/** Rough token estimate: chars / 4 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Estimate cost for directory-level enrichment (scan-time batch) */
export function estimateDirectoryCost(
  directoryCount: number,
  provider: ProviderName,
  config?: LlmConfig
): CostEstimate {
  if (provider === "ollama") {
    return {
      totalDirectories: directoryCount,
      totalTokensEstimate: directoryCount * 150, // ~150 tokens per directory prompt
      estimatedCost: "free (local)",
      isFree: true,
    };
  }

  // ~150 input tokens + ~80 output tokens per directory
  const inputTokens = directoryCount * 150;
  const outputTokens = directoryCount * 80;

  const inputCost = config?.costPer1kInput ?? DEFAULT_INPUT_COST_PER_1K[provider];
  const outputCost = config?.costPer1kOutput ?? DEFAULT_OUTPUT_COST_PER_1K[provider];

  const totalCost =
    (inputTokens / 1000) * inputCost + (outputTokens / 1000) * outputCost;

  return {
    totalDirectories: directoryCount,
    totalTokensEstimate: inputTokens + outputTokens,
    estimatedCost: formatCost(totalCost, provider),
    isFree: false,
  };
}

function formatCost(cost: number, provider: ProviderName): string {
  if (cost < 0.001) {
    return `~$${cost.toFixed(5)} (approximate — set llm.costPer1kInput in config for exact pricing)`;
  }
  return `~$${cost.toFixed(4)} (approximate — set llm.costPer1kInput in config for exact pricing)`;
}

/** Format a human-readable cost summary string for CLI output */
export function formatCostSummary(estimate: CostEstimate): string {
  const tokens = estimate.totalTokensEstimate.toLocaleString();
  return `${estimate.totalDirectories} directories, ~${tokens} tokens, estimated cost: ${estimate.estimatedCost}`;
}
