import type { LLMProvider, CompletionOptions } from "../provider.js";

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";
  readonly model: string;
  private apiKey: string;
  private baseUrl: string;

  constructor(options: { model: string; apiKey: string; baseUrl?: string }) {
    this.model = options.model;
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? "https://api.openai.com").replace(
      /\/$/,
      "",
    );
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const messages: { role: string; content: string }[] = [];

    if (options?.systemPrompt) {
      messages.push({ role: "system", content: options.systemPrompt });
    }
    messages.push({ role: "user", content: prompt });

    const body: Record<string, unknown> = {
      model: this.model,
      messages,
    };

    if (options?.temperature !== undefined)
      body.temperature = options.temperature;
    if (options?.maxTokens !== undefined)
      body.max_completion_tokens = options.maxTokens;

    const res = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`OpenAI API error (${res.status}): ${text}`);
    }

    const data = (await res.json()) as {
      choices: { message: { content: string } }[];
    };
    return data.choices[0]?.message?.content?.trim() ?? "";
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
