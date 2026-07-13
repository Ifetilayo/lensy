import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { LLMProvider } from "./provider.js";
import { OllamaProvider } from "./providers/ollama.js";
import { OpenAIProvider } from "./providers/openai.js";
import { AnthropicProvider } from "./providers/anthropic.js";
import { GoogleProvider } from "./providers/google.js";

export type ProviderName = "ollama" | "openai" | "anthropic" | "google";

export interface LlmConfig {
  provider?: ProviderName;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  ollamaUrl?: string;
  temperature?: number;
  maxTokensPerEntity?: number;
  costPer1kInput?: number;
  costPer1kOutput?: number;
}

export interface LensyConfig {
  llm?: LlmConfig;
}

const DEFAULT_MODELS: Record<ProviderName, string> = {
  ollama: "llama3.2",
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku-4-5-20251001",
  google: "gemini-2.0-flash",
};

/** Load and merge config from .lensyrc (project) → ~/.lensy/config.json (user) → env vars */
export function loadConfig(projectRoot: string): LensyConfig {
  const projectConfig = readJsonFile<LensyConfig>(
    path.join(projectRoot, ".lensyrc")
  );
  const userConfig = readJsonFile<LensyConfig>(getUserConfigPath());

  // Warn if .lensyrc contains apiKey (shouldn't be committed)
  if (projectConfig?.llm?.apiKey) {
    console.warn(
      "Warning: .lensyrc contains an apiKey — API keys should only be in env vars or ~/.lensy/config.json"
    );
  }

  // Merge: project → user → env vars (env vars win)
  const merged: LensyConfig = {
    llm: {
      ...projectConfig?.llm,
      ...userConfig?.llm,
    },
  };

  // Env var overrides (highest priority)
  const envProvider = process.env.LENSY_LLM_PROVIDER as ProviderName | undefined;
  if (envProvider) merged.llm!.provider = envProvider;

  const envBaseUrl = process.env.LENSY_LLM_BASE_URL;
  if (envBaseUrl) merged.llm!.baseUrl = envBaseUrl;

  const envOllamaUrl = process.env.LENSY_OLLAMA_URL;
  if (envOllamaUrl) merged.llm!.ollamaUrl = envOllamaUrl;

  // Resolve API key from env vars (priority order per provider)
  const envApiKey = resolveApiKey(merged.llm?.provider);
  if (envApiKey) merged.llm!.apiKey = envApiKey;

  return merged;
}

/**
 * Resolve API key from env vars.
 * Priority: LENSY_API_KEY → LENSY_{PROVIDER}_API_KEY → {PROVIDER}_API_KEY
 */
function resolveApiKey(provider?: ProviderName): string | undefined {
  // Universal key
  const universal = process.env.LENSY_API_KEY;
  if (universal) return universal;

  if (!provider || provider === "ollama") return undefined;

  const providerUpper = provider.toUpperCase();

  // Lensy-specific per-provider
  const lensyKey = process.env[`LENSY_${providerUpper}_API_KEY`];
  if (lensyKey) return lensyKey;

  // Vendor-standard fallback
  const vendorKey = process.env[`${providerUpper}_API_KEY`];
  if (vendorKey) return vendorKey;

  return undefined;
}

/** Auto-detect provider from available env vars and running services */
export async function detectProvider(config: LensyConfig): Promise<ProviderName | undefined> {
  // If explicitly configured, use that
  if (config.llm?.provider) return config.llm.provider;

  // Check env var keys
  if (process.env.OPENAI_API_KEY || process.env.LENSY_OPENAI_API_KEY || process.env.LENSY_API_KEY) {
    return "openai";
  }
  if (process.env.ANTHROPIC_API_KEY || process.env.LENSY_ANTHROPIC_API_KEY) {
    return "anthropic";
  }
  if (process.env.GOOGLE_API_KEY || process.env.LENSY_GOOGLE_API_KEY) {
    return "google";
  }

  // Check if config file has an API key with a provider
  if (config.llm?.apiKey && config.llm?.provider) {
    return config.llm.provider;
  }

  // Try Ollama as last resort
  const ollamaUrl = config.llm?.ollamaUrl ?? "http://localhost:11434";
  try {
    const res = await fetch(`${ollamaUrl}/api/tags`, {
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) return "ollama";
  } catch {
    // Ollama not running
  }

  return undefined;
}

/** Instantiate the correct LLM provider from config */
export async function resolveProvider(config: LensyConfig): Promise<LLMProvider | null> {
  const providerName = await detectProvider(config);
  if (!providerName) return null;

  const model = config.llm?.model ?? DEFAULT_MODELS[providerName];

  switch (providerName) {
    case "ollama":
      return new OllamaProvider({
        model,
        baseUrl: config.llm?.ollamaUrl,
      });

    case "openai":
      return new OpenAIProvider({
        model,
        apiKey: config.llm?.apiKey ?? "",
        baseUrl: config.llm?.baseUrl,
      });

    case "anthropic":
      return new AnthropicProvider({
        model,
        apiKey: config.llm?.apiKey ?? "",
      });

    case "google":
      return new GoogleProvider({
        model,
        apiKey: config.llm?.apiKey ?? "",
      });

    default:
      return null;
  }
}

/** Get default model for a provider */
export function getDefaultModel(provider: ProviderName): string {
  return DEFAULT_MODELS[provider];
}

/** Get user config file path: ~/.lensy/config.json */
export function getUserConfigPath(): string {
  return path.join(os.homedir(), ".lensy", "config.json");
}

/** Read and write user config */
export function readUserConfig(): LensyConfig {
  return readJsonFile<LensyConfig>(getUserConfigPath()) ?? {};
}

export function writeUserConfig(config: LensyConfig): void {
  const configDir = path.dirname(getUserConfigPath());
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }
  fs.writeFileSync(getUserConfigPath(), JSON.stringify(config, null, 2) + "\n");
}

/** Set a nested config value using dot notation (e.g. "llm.provider") */
export function setConfigValue(key: string, value: string): void {
  const config = readUserConfig();
  const parts = key.split(".");

  // Navigate to the parent object, creating intermediate objects as needed
  let current: Record<string, unknown> = config as Record<string, unknown>;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof current[parts[i]] !== "object" || current[parts[i]] === null) {
      current[parts[i]] = {};
    }
    current = current[parts[i]] as Record<string, unknown>;
  }

  // Set the leaf value
  const leaf = parts[parts.length - 1];
  // Try to parse as number if it looks like one
  const numVal = Number(value);
  current[leaf] = !isNaN(numVal) && value.trim() !== "" ? numVal : value;

  writeUserConfig(config);
}

/** Helper to safely read a JSON file, returns null if not found or invalid */
function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

/** Format config for display, masking API keys */
export function formatConfig(config: LensyConfig): string {
  const lines: string[] = [];
  const llm = config.llm;
  if (!llm || Object.keys(llm).length === 0) {
    lines.push("  (no LLM configuration)");
    return lines.join("\n");
  }

  if (llm.provider) lines.push(`  provider:    ${llm.provider}`);
  if (llm.model) lines.push(`  model:       ${llm.model}`);
  if (llm.apiKey) lines.push(`  apiKey:      ${maskKey(llm.apiKey)}`);
  if (llm.baseUrl) lines.push(`  baseUrl:     ${llm.baseUrl}`);
  if (llm.ollamaUrl) lines.push(`  ollamaUrl:   ${llm.ollamaUrl}`);
  if (llm.temperature !== undefined) lines.push(`  temperature: ${llm.temperature}`);
  if (llm.maxTokensPerEntity !== undefined) lines.push(`  maxTokens:   ${llm.maxTokensPerEntity}`);

  return lines.join("\n");
}

function maskKey(key: string): string {
  if (key.length <= 8) return "****";
  return key.slice(0, 4) + "..." + key.slice(-4);
}
