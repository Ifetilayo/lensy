import type { LLMProvider, CompletionOptions } from "../provider.js";

export class GoogleProvider implements LLMProvider {
  readonly name = "google";
  readonly model: string;
  private apiKey: string;

  constructor(options: { model: string; apiKey: string }) {
    this.model = options.model;
    this.apiKey = options.apiKey;
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const contents = [{ role: "user", parts: [{ text: prompt }] }];

    const body: Record<string, unknown> = { contents };

    if (options?.systemPrompt) {
      body.systemInstruction = { parts: [{ text: options.systemPrompt }] };
    }

    if (options?.temperature !== undefined || options?.maxTokens !== undefined) {
      const generationConfig: Record<string, unknown> = {};
      if (options?.temperature !== undefined) generationConfig.temperature = options.temperature;
      if (options?.maxTokens !== undefined) generationConfig.maxOutputTokens = options.maxTokens;
      body.generationConfig = generationConfig;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Google AI API error (${res.status}): ${text}`);
    }

    const data = (await res.json()) as {
      candidates: { content: { parts: { text: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
