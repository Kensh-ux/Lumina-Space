import {
  LEARNING_GOAL_TITLE_MAX_LENGTH,
  LEARNING_ITEM_LIMIT,
  LEARNING_ITEM_TITLE_MAX_LENGTH,
  LEARNING_STAGE_LIMIT,
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  type LearningGoal,
} from '../../lib/types';
import { resolveChatEndpoint, type AiConfig } from './aiConfig';
import type { LearningPlan } from './learning';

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

export interface AiMessage {
  role: AiRole;
  content: string;
}

export interface AiChatResult {
  content: string;
  model?: string;
}

function ensureConfig(config: AiConfig): void {
  if (!config.baseUrl || !config.model) {
    throw new AiRequestError('还没有配置 AI 接口，请先在助手里填写地址和模型。', 'config');
  }
}

function trimText(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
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
  messages: readonly AiMessage[],
  signal?: AbortSignal,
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
        temperature: 0.6,
        max_tokens: 1600,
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
  const first = choices[0] as { message?: { content?: unknown }; text?: unknown; model?: unknown };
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

function planPrompt(goal: LearningGoal): string {
  const target = goal.targetDate ? `目标日期：${goal.targetDate}` : '目标日期：未指定';
  const description = goal.description ? `补充说明：${goal.description}` : '补充说明：无';
  return [
    '请根据下面的学习目标，拆解出一份可执行的学习框架。',
    `学习目标：${goal.title}`,
    description,
    target,
    '',
    '要求：',
    '1. 按学习顺序分成 3–8 个阶段（阶段标题要具体）。',
    '2. 每个阶段列出 3–8 个可勾选完成的小任务，任务要能在一周内完成。',
    '3. 不要输出时间表，不要输出解释，只输出一个 JSON 对象。',
    '4. JSON 格式必须是：{"summary":"一句话建议","stages":[{"title":"阶段标题","items":["小任务"]}]}',
    '5. 如果目标太模糊，按最常见的学习路径给出一个合理框架。',
  ].join('\n');
}

export function buildFrameworkMessages(goal: LearningGoal): AiMessage[] {
  return [
    {
      role: 'system',
      content:
        '你是学习规划助手。你只输出合法 JSON，不使用 Markdown 代码块，不添加 JSON 之外的内容。',
    },
    {
      role: 'user',
      content: planPrompt(goal),
    },
  ];
}

function firstJsonObject(text: string): string {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new AiRequestError('AI 没有返回 JSON，请重试或换一个模型。', 'parse');
  }
  return cleaned.slice(start, end + 1);
}

function planFromUnknown(value: unknown): LearningPlan {
  if (typeof value !== 'object' || value === null) {
    throw new AiRequestError('AI 返回的 JSON 结构不对。', 'parse');
  }
  const raw = value as { summary?: unknown; stages?: unknown };
  const rawStages = Array.isArray(raw.stages) ? raw.stages : [];
  const stages: LearningPlan['stages'] = [];
  const stageTitles = new Set<string>();
  for (const rawStage of rawStages) {
    if (typeof rawStage !== 'object' || rawStage === null) {
      continue;
    }
    const stage = rawStage as { title?: unknown; items?: unknown };
    const title =
      typeof stage.title === 'string'
        ? trimText(stage.title, LEARNING_STAGE_TITLE_MAX_LENGTH)
        : '';
    const stageKey = title.toLocaleLowerCase();
    if (title.length === 0 || stageTitles.has(stageKey)) {
      continue;
    }
    stageTitles.add(stageKey);
    const items: string[] = [];
    const itemTitles = new Set<string>();
    if (Array.isArray(stage.items)) {
      for (const rawItem of stage.items) {
        if (typeof rawItem !== 'string') {
          continue;
        }
        const item = trimText(rawItem, LEARNING_ITEM_TITLE_MAX_LENGTH);
        const itemKey = item.toLocaleLowerCase();
        if (item.length === 0 || itemTitles.has(itemKey)) {
          continue;
        }
        itemTitles.add(itemKey);
        items.push(item);
        if (items.length >= LEARNING_ITEM_LIMIT) {
          break;
        }
      }
    }
    if (items.length === 0) {
      continue;
    }
    stages.push({ title, items });
    if (stages.length >= LEARNING_STAGE_LIMIT) {
      break;
    }
  }
  if (stages.length === 0) {
    throw new AiRequestError('AI 返回的框架里没有可用的阶段或任务。', 'parse');
  }
  return {
    summary: typeof raw.summary === 'string' ? trimText(raw.summary, 500) : '',
    stages,
  };
}

export function parseLearningPlan(content: string): LearningPlan {
  let parsed: unknown;
  try {
    parsed = JSON.parse(firstJsonObject(content));
  } catch (error) {
    if (error instanceof AiRequestError) {
      throw error;
    }
    throw new AiRequestError('AI 返回的 JSON 无法解析，请重试。', 'parse');
  }
  return planFromUnknown(parsed);
}

export async function generateLearningPlan(
  config: AiConfig,
  goal: LearningGoal,
  signal?: AbortSignal,
): Promise<{ plan: LearningPlan; raw: string }> {
  const result = await chatComplete(config, buildFrameworkMessages(goal), signal);
  return { plan: parseLearningPlan(result.content), raw: result.content };
}

function planContext(goal: LearningGoal): string {
  if (goal.stages.length === 0) {
    return '当前框架：还没有阶段。';
  }
  const lines: string[] = [`当前目标：${goal.title}`];
  for (const stage of goal.stages) {
    const items = stage.items
      .slice(0, 12)
      .map((item) => `${item.done ? '[x]' : '[ ]'} ${item.title}`)
      .join('；');
    lines.push(`- ${stage.title}${items ? `：${items}` : ''}`);
  }
  return lines.join('\n');
}

export function buildAssistantMessages(
  goal: LearningGoal,
  history: readonly AiMessage[],
  message: string,
): AiMessage[] {
  const system: AiMessage = {
    role: 'system',
    content: [
      '你是 Lumina-Space 的学习助手，语气简洁、具体、鼓励人。',
      '你正在帮助用户推进下面这个学习目标。',
      planContext(goal),
      '回答要短，必要时给出下一步行动；不要编造用户没有提供的进度。',
    ].join('\n'),
  };
  const recent = history
    .filter((item) => item.role === 'user' || item.role === 'assistant')
    .slice(-12)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 2000) }) as AiMessage);
  const safeMessage = trimText(message, 2000);
  return [system, ...recent, { role: 'user', content: safeMessage }];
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

export const MAX_ASSISTANT_HISTORY = 24;
export const MAX_ASSISTANT_MESSAGE = 2000;
export const MAX_GOAL_TITLE_IN_PROMPT = LEARNING_GOAL_TITLE_MAX_LENGTH;