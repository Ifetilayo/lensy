// Provider interface + implementations
export type { LLMProvider, CompletionOptions } from "./provider.js";
export { OllamaProvider } from "./providers/ollama.js";
export { OpenAIProvider } from "./providers/openai.js";
export { AnthropicProvider } from "./providers/anthropic.js";
export { GoogleProvider } from "./providers/google.js";

// Configuration
export {
  loadConfig,
  resolveProvider,
  detectProvider,
  getDefaultModel,
  getUserConfigPath,
  readUserConfig,
  writeUserConfig,
  setConfigValue,
  formatConfig,
} from "./config.js";
export type { TerrainConfig, LlmConfig, ProviderName } from "./config.js";

// Prompts
export {
  buildDirectoryPrompt,
  buildEntityPrompt,
  PROMPT_VERSION,
} from "./prompts.js";

// Cost estimation
export {
  estimateTokens,
  estimateDirectoryCost,
  formatCostSummary,
} from "./cost.js";

// Enrichment engine
export {
  enrichDirectories,
  enrichEntity,
} from "./enrichment.js";
export type {
  EnrichmentResult,
  DirectoryEnrichOptions,
  EntityEnrichOptions,
} from "./enrichment.js";
