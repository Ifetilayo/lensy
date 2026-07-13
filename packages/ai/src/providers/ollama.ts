import type { LLMProvider, CompletionOptions } from "../provider.js";

export class OllamaProvider implements LLMProvider {
  readonly name = "ollama";
  readonly model: string;
  private baseUrl: string;

  constructor(options: { model: string; baseUrl?: string }) {
    this.model = options.model;
    this.baseUrl = (options.baseUrl ?? "http://localhost:11434").replace(/\/$/, "");
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const body: Record<string, unknown> = {
      model: this.model,
      prompt,
      stream: false,
    };

    if (options?.systemPrompt) body.system = options.systemPrompt;
    if (options?.temperature !== undefined) body.temperature = options.temperature;
    if (options?.maxTokens !== undefined) body.num_predict = options.maxTokens;

    const res = await fetch(`${this.baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Ollama API error (${res.status}): ${text}`);
    }

    const data = (await res.json()) as { response: string };
    return data.response.trim();
  }

  async isAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { models?: { name: string }[] };
      const models = data.models ?? [];
      return models.some((m) => m.name === this.model || m.name.startsWith(`${this.model}:`));
    } catch {
      return false;
    }
  }

  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /** List models available on the Ollama server */
  static async listModels(baseUrl?: string): Promise<string[]> {
    const url = (baseUrl ?? "http://localhost:11434").replace(/\/$/, "");
    try {
      const res = await fetch(`${url}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { models?: { name: string }[] };
      return (data.models ?? []).map((m) => m.name);
    } catch {
      return [];
    }
  }
}
