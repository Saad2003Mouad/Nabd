import { getAiConfig } from './config';
import { getCircuitBreaker } from '@/lib/circuit-breaker';

const aiBreaker = getCircuitBreaker('groq-ai', { failureThreshold: 5, cooldownMs: 30_000 });

export type GroqToolDefinition = {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type GroqToolResult = {
  name: string;
  ok: boolean;
  summary: string;
  data?: unknown;
};

type GroqMessage =
  | { role: 'system' | 'user' | 'assistant'; content: string | null; tool_calls?: GroqToolCall[] }
  | { role: 'tool'; content: string; tool_call_id: string; name: string };

type GroqToolCall = {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
};

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: GroqToolCall[];
    };
  }>;
  error?: { message?: string; code?: string; type?: string };
};

export type GroqRunResult =
  | {
      ok: true;
      answer: string;
      toolsUsed: GroqToolResult[];
      model: string;
      keySlot: number;
    }
  | {
      ok: false;
      error: string;
      status?: number;
      retryable: boolean;
    };

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_ROUNDS = 3;

let cursor = 0;

function extractError(payload: GroqResponse | null, status: number) {
  const message = payload?.error?.message?.trim();
  if (message) return message.slice(0, 240);
  return `AI provider returned HTTP ${status}`;
}

function parseToolArguments(raw: string) {
  try {
    const value = JSON.parse(raw || '{}') as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

async function callCompletion(input: {
  key: string;
  model: string;
  messages: GroqMessage[];
  tools: GroqToolDefinition[];
  maxTokens: number;
  temperature?: number;
  json?: boolean;
}) {
  const body: Record<string, unknown> = {
    model: input.model,
    messages: input.messages,
    temperature: input.temperature ?? 0.35,
    max_tokens: input.maxTokens,
    stream: false,
  };
  if (input.tools.length) {
    body.tools = input.tools;
    body.tool_choice = 'auto';
  }
  if (/^openai\/gpt-oss/i.test(input.model)) {
    // Keep hidden reasoning from exhausting the answer token budget.
    body.reasoning_effort = 'low';
  }
  if (input.json) {
    body.response_format = { type: 'json_object' };
  }

  if (!aiBreaker.canExecute()) {
    return {
      ok: false as const,
      status: 503,
      error: 'AI provider circuit breaker open after repeated failures; using grounded fallback',
      retryable: false,
    };
  }

  let response: Response;
  try {
    response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${input.key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    aiBreaker.recordFailure();
    return {
      ok: false as const,
      status: 503,
      error: error instanceof Error ? error.message : 'AI provider network error',
      retryable: true,
    };
  }

  let payload: GroqResponse | null = null;
  try {
    payload = (await response.json()) as GroqResponse;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status >= 500 || response.status === 429) aiBreaker.recordFailure();
    return {
      ok: false as const,
      status: response.status,
      error: extractError(payload, response.status),
      retryable: response.status === 401 || response.status === 403 || response.status === 429 || response.status >= 500,
    };
  }

  const message = payload?.choices?.[0]?.message;
  if (!message) {
    aiBreaker.recordFailure();
    return {
      ok: false as const,
      status: 502,
      error: 'AI provider returned an empty response',
      retryable: true,
    };
  }

  aiBreaker.recordSuccess();
  return { ok: true as const, message };
}

export async function runGroqAgent(input: {
  systemPrompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
  tools?: GroqToolDefinition[];
  executeTool?: (name: string, args: Record<string, unknown>) => Promise<GroqToolResult>;
  maxTokens?: number;
}): Promise<GroqRunResult> {
  const config = getAiConfig();
  if (!config.featureEnabled) {
    return { ok: false, error: 'AI feature is disabled', retryable: false };
  }
  if (!config.keys.length) {
    return { ok: false, error: 'AI provider key is not configured', retryable: false };
  }

  const tools = input.tools ?? [];
  const history = input.history
    .filter((turn) => turn.content.trim())
    .slice(-8)
    .map((turn) => ({ role: turn.role, content: turn.content.slice(0, 2_000) }) as GroqMessage);

  const messages: GroqMessage[] = [
    { role: 'system', content: input.systemPrompt },
    ...history,
    { role: 'user', content: input.userMessage.slice(0, 2_000) },
  ];

  const toolsUsed: GroqToolResult[] = [];
  const start = cursor++ % config.keys.length;

  for (let attempt = 0; attempt < config.keys.length; attempt += 1) {
    const keySlot = (start + attempt) % config.keys.length;
    const key = config.keys[keySlot];
    if (!key) continue;

    // A key switch restarts the exchange because a partially completed tool
    // loop cannot be resumed safely across provider accounts.
    const working = messages.map((message) => ({ ...message }));

    try {
      for (let round = 0; round < MAX_ROUNDS; round += 1) {
        const completion = await callCompletion({
          key,
          model: config.model,
          messages: working,
          tools,
          maxTokens: input.maxTokens ?? 900,
        });

        if (!completion.ok) {
          if (completion.retryable && attempt < config.keys.length - 1) break;
          return {
            ok: false,
            error: completion.error,
            status: completion.status,
            retryable: completion.retryable,
          };
        }

        const message = completion.message;
        const toolCalls = message.tool_calls ?? [];

        if (!toolCalls.length) {
          const answer = (message.content ?? '').trim();
          if (!answer) {
            return { ok: false, error: 'AI provider returned an empty answer', retryable: true };
          }
          return { ok: true, answer, toolsUsed, model: config.model, keySlot };
        }

        if (!input.executeTool) {
          return { ok: false, error: 'AI requested a tool but none are available', retryable: false };
        }

        working.push({
          role: 'assistant',
          content: message.content ?? null,
          tool_calls: toolCalls,
        });

        for (const call of toolCalls) {
          const name = call.function?.name ?? 'unknown';
          const args = parseToolArguments(call.function?.arguments ?? '{}');
          let result: GroqToolResult;
          try {
            result = await input.executeTool(name, args);
          } catch (error) {
            console.error('[ai] tool execution failed', { name, error });
            result = { name, ok: false, summary: 'Tool execution failed' };
          }
          toolsUsed.push(result);
          working.push({
            role: 'tool',
            tool_call_id: call.id,
            name,
            content: JSON.stringify(
              result.ok
                ? { ok: true, summary: result.summary, data: result.data ?? null }
                : { ok: false, summary: result.summary },
            ),
          });
        }
      }

      return { ok: false, error: 'AI did not finish within the allowed steps', retryable: false };
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      if (isTimeout && attempt < config.keys.length - 1) continue;
      console.error('[ai] provider call failed', error instanceof Error ? error.message : error);
      return {
        ok: false,
        error: isTimeout ? 'AI provider timed out' : 'AI provider is unreachable',
        retryable: true,
      };
    }
  }

  return { ok: false, error: 'No AI provider key could serve the request', retryable: true };
}

/**
 * One-shot completion for bounded, server-built tasks such as documentation
 * drafting. Unlike the chat agent, the prompt is not truncated to the chat
 * limits; callers are responsible for sending only the minimum clinical facts
 * needed for the task and for never treating the answer as a signed record.
 */
export async function runGroqSingleTurn(input: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  json?: boolean;
}): Promise<GroqRunResult> {
  const config = getAiConfig();
  if (!config.featureEnabled) {
    return { ok: false, error: 'AI feature is disabled', retryable: false };
  }
  if (!config.keys.length) {
    return { ok: false, error: 'AI provider key is not configured', retryable: false };
  }

  const messages: GroqMessage[] = [
    { role: 'system', content: input.systemPrompt.slice(0, 8_000) },
    { role: 'user', content: input.userPrompt.slice(0, 24_000) },
  ];
  const start = cursor++ % config.keys.length;

  for (let attempt = 0; attempt < config.keys.length; attempt += 1) {
    const keySlot = (start + attempt) % config.keys.length;
    const key = config.keys[keySlot];
    if (!key) continue;

    try {
      const completion = await callCompletion({
        key,
        model: config.model,
        messages,
        tools: [],
        maxTokens: input.maxTokens ?? 1_600,
        temperature: input.temperature ?? 0.2,
        json: input.json,
      });

      if (!completion.ok) {
        if (completion.retryable && attempt < config.keys.length - 1) continue;
        return {
          ok: false,
          error: completion.error,
          status: completion.status,
          retryable: completion.retryable,
        };
      }

      const answer = (completion.message.content ?? '').trim();
      if (!answer) {
        return { ok: false, error: 'AI provider returned an empty answer', retryable: true };
      }
      return { ok: true, answer, toolsUsed: [], model: config.model, keySlot };
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      if (isTimeout && attempt < config.keys.length - 1) continue;
      console.error('[ai] single-turn call failed', error instanceof Error ? error.message : error);
      return {
        ok: false,
        error: isTimeout ? 'AI provider timed out' : 'AI provider is unreachable',
        retryable: true,
      };
    }
  }

  return { ok: false, error: 'No AI provider key could serve the request', retryable: true };
}
