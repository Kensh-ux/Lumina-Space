import { resolveChatEndpoint, type AiConfig } from './aiConfig';

export type AiErrorKind = 'config' | 'network' | 'http' | 'parse' | 'abort';

export class AiRequestError extends Error {
  readonly kind: AiErrorKind;
  readonly status?: number;

  constructor(message: string, kind: AiErrorKind, status?: number) {
    super(message);
    this.name = 'AiRequestError';
    this.kind = kind;
    this.status = status;
  }
}

export type AiRole = 'system' | 'user' | 'assistant';

export type AiContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface AiApiMessage {
  role: AiRole;
  content: string | AiContentPart[];
}

export interface AiChatResult {
  content: string;
  model?: string;
}

export interface ChatCompleteOptions {
  temperature?: number;
  maxTokens?: number;
}

function ensureConfig(config: AiConfig): void {
  if (!config.baseUrl || !config.model) {
    throw new AiRequestError('还没有配置 AI 接口，请先填写地址和模型。', 'config');
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const text = (await response.text()).trim();
    return text.slice(0, 240);
  } catch {
    return '';
  }
}

export async function chatComplete(
  config: AiConfig,
  messages: readonly AiApiMessage[],
  signal?: AbortSignal,
  options: ChatCompleteOptions = {},
): Promise<AiChatResult> {
  ensureConfig(config);
  let response: Response;
  try {
    response = await fetch(resolveChatEndpoint(config.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: options.temperature ?? 0.6,
        max_tokens: options.maxTokens ?? 2000,
      }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiRequestError('请求已取消。', 'abort');
    }
    throw new AiRequestError(
      '无法连接接口。请检查地址、网络，以及服务商是否允许浏览器跨域调用。',
      'network',
    );
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response);
    throw new AiRequestError(
      `接口返回 HTTP ${response.status}${detail ? `：${detail}` : ''}`,
      'http',
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AiRequestError('接口返回的内容不是 JSON。', 'parse');
  }
  const choices =
    typeof payload === 'object' && payload !== null
      ? (payload as { choices?: unknown }).choices
      : undefined;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new AiRequestError('接口返回的 JSON 里没有 choices。', 'parse');
  }
  const first = choices[0] as {
    message?: { content?: unknown };
    text?: unknown;
    model?: unknown;
  };
  const content =
    typeof first?.message?.content === 'string'
      ? first.message.content
      : typeof first?.text === 'string'
        ? first.text
        : '';
  if (content.trim().length === 0) {
    throw new AiRequestError('接口没有返回文字内容。', 'parse');
  }
  return {
    content,
    model: typeof first.model === 'string' ? first.model : undefined,
  };
}

export function describeAiError(error: unknown): string {
  if (error instanceof AiRequestError) {
    return error.message;
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return '请求已取消。';
  }
  return '请求失败，请稍后重试。';
}

export function trimAiText(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

export function textMessage(role: AiRole, content: string): AiApiMessage {
  return { role, content };
}
