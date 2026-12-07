import {
  LEARNING_ITEM_LIMIT,
  LEARNING_ITEM_TITLE_MAX_LENGTH,
  LEARNING_STAGE_LIMIT,
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  type LearningGoal,
} from '../../lib/types';
import {
  AiRequestError,
  chatComplete,
  trimAiText,
  type AiApiMessage,
} from './aiClient';
import type { AiConfig } from './aiConfig';

export interface AiPlanStage {
  title: string;
  items: string[];
}

/** 与学习模块的 LearningPlan 结构一致，AI 模块不直接依赖 learning 内部实现。 */
export interface AiLearningPlan {
  summary: string;
  stages: AiPlanStage[];
}

export const MAX_PLAN_PROMPT = 1200;

function currentFrameworkText(goal: LearningGoal): string {
  if (goal.stages.length === 0) {
    return '当前框架：还没有阶段。';
  }
  return [
    '当前框架（先参考，避免重复；用户要求合并时会保留已有进度）：',
    ...goal.stages
      .slice(0, 12)
      .map((stage) => `- ${stage.title}（${stage.items.length} 个条目）`),
  ].join('\n');
}

function planPrompt(goal: LearningGoal, extraPrompt: string): string {
  const target = goal.targetDate ? `目标日期：${goal.targetDate}` : '目标日期：未指定';
  const description = goal.description ? `补充说明：${goal.description}` : '补充说明：无';
  const requirement = trimAiText(extraPrompt, MAX_PLAN_PROMPT);
  return [
    '请根据下面的学习目标，拆解出一份可执行的学习框架。',
    `学习目标：${goal.title}`,
    description,
    target,
    requirement ? `用户的额外要求（优先满足）：${requirement}` : '用户的额外要求：无',
    '',
    currentFrameworkText(goal),
    '',
    '要求：',
    '1. 按学习顺序分成 3–8 个阶段（阶段标题要具体）。',
    '2. 每个阶段列出 3–8 个可勾选完成的小任务，任务要能在一周内完成。',
    '3. 不要输出时间表，不要输出解释，只输出一个 JSON 对象。',
    '4. JSON 格式必须是：{"summary":"一句话建议","stages":[{"title":"阶段标题","items":["小任务"]}]}',
    '5. 如果目标太模糊，按最常见的学习路径给出一个合理框架。',
    '6. 如果用户给了额外要求，以额外要求为准。',
  ].join('\n');
}

export function buildFrameworkMessages(
  goal: LearningGoal,
  extraPrompt = '',
): AiApiMessage[] {
  return [
    {
      role: 'system',
      content:
        '你是学习规划助手。你只输出合法 JSON，不使用 Markdown 代码块，不添加 JSON 之外的内容。',
    },
    {
      role: 'user',
      content: planPrompt(goal, extraPrompt),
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

function planFromUnknown(value: unknown): AiLearningPlan {
  if (typeof value !== 'object' || value === null) {
    throw new AiRequestError('AI 返回的 JSON 结构不对。', 'parse');
  }
  const raw = value as { summary?: unknown; stages?: unknown };
  const rawStages = Array.isArray(raw.stages) ? raw.stages : [];
  const stages: AiPlanStage[] = [];
  const stageTitles = new Set<string>();
  for (const rawStage of rawStages) {
    if (typeof rawStage !== 'object' || rawStage === null) {
      continue;
    }
    const stage = rawStage as { title?: unknown; items?: unknown };
    const title =
      typeof stage.title === 'string'
        ? trimAiText(stage.title, LEARNING_STAGE_TITLE_MAX_LENGTH)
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
        const item = trimAiText(rawItem, LEARNING_ITEM_TITLE_MAX_LENGTH);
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
    summary: typeof raw.summary === 'string' ? trimAiText(raw.summary, 500) : '',
    stages,
  };
}

export function parseLearningPlan(content: string): AiLearningPlan {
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
  extraPrompt = '',
  signal?: AbortSignal,
): Promise<{ plan: AiLearningPlan; raw: string }> {
  const result = await chatComplete(config, buildFrameworkMessages(goal, extraPrompt), signal, {
    temperature: 0.5,
    maxTokens: 2200,
  });
  return { plan: parseLearningPlan(result.content), raw: result.content };
}
