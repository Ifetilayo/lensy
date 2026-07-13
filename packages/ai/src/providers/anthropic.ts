import type { LLMProvider, CompletionOptions } from "../provider.js";

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic";
  readonly model: string;
  private apiKey: string;

  constructor(options: { model: string; apiKey: string }) {
    this.model = options.model;
    this.apiKey = options.apiKey;
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const body: Record<string, unknown> = {
      model: this.model,
      max_tokens: options?.maxTokens ?? 1024,
      messages: [{ role: "user", content: prompt }],
    };

    if (options?.systemPrompt) body.system = options.systemPrompt;
    if (options?.temperature !== undefined) body.temperature = options.temperature;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Anthropic API error (${res.status}): ${text}`);
    }

    const data = (await res.json()) as {
      content: { type: string; text: string }[];
    };
    const textBlock = data.content.find((c) => c.type === "text");
    return textBlock?.text?.trim() ?? "";
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
