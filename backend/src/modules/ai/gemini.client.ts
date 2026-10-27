import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/*
 * Gemini over its REST API (generateContent), with function calling. No SDK: the calls
 * are plain JSON and this keeps the dependency list as it is.
 * https://ai.google.dev/api/generate-content
 */

export interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
  // Thinking models sign their function calls; the part must go back unchanged.
  thoughtSignature?: string;
  thought?: boolean;
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters?: Record<string, unknown>;
}

interface GenerateResponse {
  candidates?: { content?: GeminiContent; finishReason?: string }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { code: number; message: string; status: string };
}

export class GeminiError extends Error {}

// gemini-2.0-flash has been retired; override with GEMINI_MODEL when this one is.
const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com';

@Injectable()
export class GeminiClient {
  private readonly logger = new Logger(GeminiClient.name);
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('GEMINI_API_KEY') ?? '';
    this.model = config.get<string>('GEMINI_MODEL') || DEFAULT_MODEL;
    // Overridable for tests against a local fake API
    this.baseUrl = config.get<string>('GEMINI_BASE_URL') || DEFAULT_BASE_URL;
    if (!this.apiKey) {
      this.logger.warn('GEMINI_API_KEY not set: AI commands are off');
    }
  }

  get enabled(): boolean {
    return this.apiKey.length > 0;
  }

  /** One model turn: the content the model produced (text and/or function calls). */
  async generate(params: {
    system: string;
    contents: GeminiContent[];
    tools?: FunctionDeclaration[];
    maxOutputTokens?: number;
  }): Promise<GeminiContent> {
    if (!this.enabled) throw new GeminiError('AI is not configured');

    const body = {
      systemInstruction: { parts: [{ text: params.system }] },
      contents: params.contents,
      ...(params.tools?.length && {
        tools: [{ functionDeclarations: params.tools }],
      }),
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: params.maxOutputTokens ?? 1024,
        // Flash models answer faster and cheaper without thinking; Pro models require it.
        ...(this.model.includes('flash') && {
          thinkingConfig: { thinkingBudget: 0 },
        }),
      },
    };

    const response = await fetch(
      `${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      },
    );
    const data = (await response.json().catch(() => ({}))) as GenerateResponse;
    if (!response.ok || data.error) {
      // The message names the problem (quota, bad model); it never contains the key.
      throw new GeminiError(
        `Gemini HTTP ${response.status}: ${data.error?.message ?? 'no details'}`,
      );
    }

    const content = data.candidates?.[0]?.content;
    if (!content?.parts?.length) {
      throw new GeminiError(
        `Gemini returned no content (${data.candidates?.[0]?.finishReason ?? 'unknown reason'})`,
      );
    }
    const usage = data.usageMetadata;
    this.logger.debug(
      `tokens in ${usage?.promptTokenCount ?? '?'}, out ${usage?.candidatesTokenCount ?? '?'}`,
    );
    return { role: 'model', parts: content.parts };
  }
}

/** The text parts of a model turn, joined. */
export function textOf(content: GeminiContent): string {
  return content.parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
}
