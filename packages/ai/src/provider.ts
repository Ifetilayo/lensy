/** Core LLM provider abstraction. All providers implement this interface. */

export interface LLMProvider {
  /** Provider identifier (e.g. "ollama", "openai", "anthropic", "google") */
  name: string;
  /** Model being used (e.g. "gpt-4o-mini", "claude-haiku-4-5-20251001") */
  model: string;
  /** Send a completion request and return the text response */
  complete(prompt: string, options?: CompletionOptions): Promise<string>;
  /** Check if this provider is reachable and configured */
  isAvailable(): Promise<boolean>;
  /** Rough token estimate: chars / 4 */
  estimateTokens(text: string): number;
}

export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}
