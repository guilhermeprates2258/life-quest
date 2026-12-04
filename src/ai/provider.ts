/* The AI gateway's provider: called only on the server, so the API key never reaches the browser. Structured output
   is obtained with a forced tool call whose input schema is generated from the Zod contract; the result is parsed
   with the same contract, so nothing unvalidated leaves this module. */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export interface LlmProvider {
  structured<T extends z.ZodType>(name: string, schema: T, system: string, user: string): Promise<z.infer<T>>;
}

export const DEFAULT_MODEL = "claude-sonnet-5-5";

export class AnthropicProvider implements LlmProvider {
  private client: Anthropic;
  constructor(apiKey: string, private model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL) {
    this.client = new Anthropic({ apiKey, timeout: 30_000, maxRetries: 1 });
  }

  async structured<T extends z.ZodType>(name: string, schema: T, system: string, user: string): Promise<z.infer<T>> {
    const inputSchema = z.toJSONSchema(schema) as Record<string, unknown>;
    delete inputSchema.$schema;
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: 1000,
      system,
      messages: [{ role: "user", content: user }],
      tools: [{ name, description: "Registra a saída estruturada deste passo.", input_schema: inputSchema as Anthropic.Tool.InputSchema }],
      tool_choice: { type: "tool", name },
    });
    const block = res.content.find((b) => b.type === "tool_use");
    if (!block || block.type !== "tool_use") throw new Error("no structured output");
    return schema.parse(block.input);
  }
}

/** The configured provider, or null when no key is set (the flow then uses the deterministic rules). */
export function provider(): LlmProvider | null {
  const key = process.env.ANTHROPIC_API_KEY;
  return key ? new AnthropicProvider(key) : null;
}

/** Whether answers leave the app for an AI provider; the privacy copy says so only when it is true. */
export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}
