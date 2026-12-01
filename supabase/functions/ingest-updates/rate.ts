import { STOP_CODES } from './constants.ts';
import { buildChatRequest, type ChatRequest } from './prompt.ts';
import { validateAiOutput, type RatedUpdate } from './validate.ts';

export type ModelResponse = {
  status: number;
  body: unknown;
};

export type ModelClient = {
  complete(request: ChatRequest, signal: AbortSignal): Promise<ModelResponse>;
};

export type RateResult =
  | { kind: 'publish'; value: RatedUpdate; tokens: TokenUse | null }
  | { kind: 'skip'; reason: string; tokens: TokenUse | null }
  | { kind: 'invalid'; reason: string; tokens: TokenUse | null }
  | { kind: 'http'; status: number; code: string | null; stopRun: boolean };

export type TokenUse = { input: number; output: number };

const STOP = new Set<string>(STOP_CODES);

export function httpStopsRun(status: number, code: string | null): boolean {
  if (code != null && STOP.has(code)) return true;
  return status === 401 || status === 403 || status === 404 || status === 429 || status >= 500;
}

function errorCode(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const error = (body as { error?: { code?: unknown } }).error;
  return typeof error?.code === 'string' ? error.code : null;
}

function tokenUse(body: unknown): TokenUse | null {
  if (!body || typeof body !== 'object') return null;
  const usage = (body as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } }).usage;
  if (!usage) return null;
  const input = usage.prompt_tokens;
  const output = usage.completion_tokens;
  if (typeof input !== 'number' || typeof output !== 'number') return null;
  if (!Number.isFinite(input) || !Number.isFinite(output) || input < 0 || output < 0) return null;
  return { input: Math.round(input), output: Math.round(output) };
}

function messageContent(body: unknown): { content: string | null; truncated: boolean } {
  if (!body || typeof body !== 'object') return { content: null, truncated: false };
  const choice = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choice) || !choice[0] || typeof choice[0] !== 'object') {
    return { content: null, truncated: false };
  }
  const first = choice[0] as {
    finish_reason?: unknown;
    message?: { content?: unknown };
  };
  const content = first.message?.content;
  return {
    content: typeof content === 'string' ? content : null,
    truncated: first.finish_reason === 'length',
  };
}

export async function rateItem(
  item: { title: string; sourceUrl: string; body: string },
  client: ModelClient,
  signal: AbortSignal,
): Promise<RateResult> {
  const response = await client.complete(
    buildChatRequest(item.title, item.sourceUrl, item.body),
    signal,
  );
  if (response.status !== 200) {
    const code = errorCode(response.body);
    return {
      kind: 'http',
      status: response.status,
      code,
      stopRun: httpStopsRun(response.status, code),
    };
  }

  const tokens = tokenUse(response.body);
  const message = messageContent(response.body);
  if (!message.content || message.truncated) {
    return { kind: 'invalid', reason: 'empty_or_truncated', tokens };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(message.content);
  } catch {
    return { kind: 'invalid', reason: 'not_json', tokens };
  }

  const verdict = validateAiOutput(parsed);
  if (!verdict.ok) return { kind: 'invalid', reason: verdict.reason, tokens };
  if (verdict.action === 'skip') return { kind: 'skip', reason: verdict.reason, tokens };
  return { kind: 'publish', value: verdict.value, tokens };
}
