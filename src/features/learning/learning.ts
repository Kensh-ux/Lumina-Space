import { toLocalDateString } from '../../lib/date';
import {
  LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  LEARNING_GOAL_LIMIT,
  LEARNING_GOAL_TITLE_MAX_LENGTH,
  LEARNING_ITEM_LIMIT,
  LEARNING_ITEM_TITLE_MAX_LENGTH,
  LEARNING_STAGE_LIMIT,
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  type LearningGoal,
  type LearningItem,
  type LearningStage,
} from '../../lib/types';

let idCounter = 0;

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

function trimToLength(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

export interface LearningGoalInput {
  title: string;
  description?: string;
  targetDate?: string | null;
}

export interface LearningProgress {
  done: number;
  total: number;
  percent: number;
}

export interface StageProgress extends LearningProgress {
  stageId: string;
  stageTitle: string;
}

export interface NextLearningItem {
  stageId: string;
  stageTitle: string;
  item: LearningItem;
}

export interface LearningDayCount {
  date: string;
  label: string;
  count: number;
}

export interface LearningPlanStage {
  title: string;
  items: string[];
}

export interface LearningPlan {
  summary: string;
  stages: LearningPlanStage[];
}

export type PlanApplyMode = 'merge' | 'replace';

export function createLearningGoal(
  input: LearningGoalInput,
  now: Date = new Date(),
): LearningGoal | null {
  const title = trimToLength(input.title, LEARNING_GOAL_TITLE_MAX_LENGTH);
  if (title.length === 0) {
    return null;
  }
  const timestamp = now.toISOString();
  const goal: LearningGoal = {
    id: createId('goal'),
    title,
    stages: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const description = trimToLength(
    input.description ?? '',
    LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  );
  if (description.length > 0) {
    goal.description = description;
  }
  if (input.targetDate) {
    goal.targetDate = input.targetDate;
  }
  return goal;
}

export function updateLearningGoal(
  goal: LearningGoal,
  input: LearningGoalInput,
  now: Date = new Date(),
): LearningGoal {
  const title = trimToLength(input.title, LEARNING_GOAL_TITLE_MAX_LENGTH);
  if (title.length === 0) {
    return goal;
  }
  const next: LearningGoal = {
    ...goal,
    title,
    updatedAt: now.toISOString(),
  };
  const description = trimToLength(
    input.description ?? '',
    LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  );
  if (description.length > 0) {
    next.description = description;
  } else {
    delete next.description;
  }
  if (input.targetDate) {
    next.targetDate = input.targetDate;
  } else {
    delete next.targetDate;
  }
  return next;
}

function withStages(goal: LearningGoal, stages: LearningStage[], now: Date): LearningGoal {
  return {
    ...goal,
    stages: stages.slice(0, LEARNING_STAGE_LIMIT),
    updatedAt: now.toISOString(),
  };
}

export function addLearningStage(
  goal: LearningGoal,
  title: string,
  now: Date = new Date(),
): LearningGoal {
  if (goal.stages.length >= LEARNING_STAGE_LIMIT) {
    return goal;
  }
  const trimmed = trimToLength(title, LEARNING_STAGE_TITLE_MAX_LENGTH);
  if (trimmed.length === 0) {
    return goal;
  }
  const stage: LearningStage = {
    id: createId('stage'),
    title: trimmed,
    items: [],
  };
  return withStages(goal, [...goal.stages, stage], now);
}

export function renameLearningStage(
  goal: LearningGoal,
  stageId: string,
  title: string,
  now: Date = new Date(),
): LearningGoal {
  const trimmed = trimToLength(title, LEARNING_STAGE_TITLE_MAX_LENGTH);
  if (trimmed.length === 0) {
    return goal;
  }
  const stages = goal.stages.map((stage) =>
    stage.id === stageId ? { ...stage, title: trimmed } : stage,
  );
  return withStages(goal, stages, now);
}

export function deleteLearningStage(
  goal: LearningGoal,
  stageId: string,
  now: Date = new Date(),
): LearningGoal {
  return withStages(
    goal,
    goal.stages.filter((stage) => stage.id !== stageId),
    now,
  );
}

export function addLearningItem(
  goal: LearningGoal,
  stageId: string,
  title: string,
  now: Date = new Date(),
): LearningGoal {
  const trimmed = trimToLength(title, LEARNING_ITEM_TITLE_MAX_LENGTH);
  if (trimmed.length === 0) {
    return goal;
  }
  const timestamp = now.toISOString();
  const stages = goal.stages.map((stage) => {
    if (stage.id !== stageId || stage.items.length >= LEARNING_ITEM_LIMIT) {
      return stage;
    }
    return {
      ...stage,
      items: [
        ...stage.items,
        {
          id: createId('item'),
          title: trimmed,
          done: false,
          completedAt: null,
          createdAt: timestamp,
        },
      ],
    };
  });
  return withStages(goal, stages, now);
}

export function renameLearningItem(
  goal: LearningGoal,
  stageId: string,
  itemId: string,
  title: string,
  now: Date = new Date(),
): LearningGoal {
  const trimmed = trimToLength(title, LEARNING_ITEM_TITLE_MAX_LENGTH);
  if (trimmed.length === 0) {
    return goal;
  }
  const stages = goal.stages.map((stage) =>
    stage.id === stageId
      ? {
          ...stage,
          items: stage.items.map((item) =>
            item.id === itemId ? { ...item, title: trimmed } : item,
          ),
        }
      : stage,
  );
  return withStages(goal, stages, now);
}

export function toggleLearningItem(
  goal: LearningGoal,
  stageId: string,
  itemId: string,
  now: Date = new Date(),
): LearningGoal {
  const timestamp = now.toISOString();
  const stages = goal.stages.map((stage) =>
    stage.id === stageId
      ? {
          ...stage,
          items: stage.items.map((item) => {
            if (item.id !== itemId) {
              return item;
            }
            const done = !item.done;
            return {
              ...item,
              done,
              completedAt: done ? timestamp : null,
            };
          }),
        }
      : stage,
  );
  return withStages(goal, stages, now);
}

export function deleteLearningItem(
  goal: LearningGoal,
  stageId: string,
  itemId: string,
  now: Date = new Date(),
): LearningGoal {
  const stages = goal.stages.map((stage) =>
    stage.id === stageId
      ? { ...stage, items: stage.items.filter((item) => item.id !== itemId) }
      : stage,
  );
  return withStages(goal, stages, now);
}

export function getLearningProgress(goal: LearningGoal): LearningProgress {
  let done = 0;
  let total = 0;
  for (const stage of goal.stages) {
    for (const item of stage.items) {
      total += 1;
      if (item.done) {
        done += 1;
      }
    }
  }
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function getStageProgress(goal: LearningGoal): StageProgress[] {
  return goal.stages.map((stage) => {
    const done = stage.items.filter((item) => item.done).length;
    const total = stage.items.length;
    return {
      stageId: stage.id,
      stageTitle: stage.title,
      done,
      total,
      percent: total === 0 ? 0 : Math.round((done / total) * 100),
    };
  });
}

export function getNextLearningItems(goal: LearningGoal, limit = 3): NextLearningItem[] {
  const next: NextLearningItem[] = [];
  for (const stage of goal.stages) {
    for (const item of stage.items) {
      if (!item.done && next.length < limit) {
        next.push({ stageId: stage.id, stageTitle: stage.title, item });
      }
    }
  }
  return next;
}

export function getRecentCompletionCounts(
  goal: LearningGoal,
  days = 7,
  now: Date = new Date(),
): LearningDayCount[] {
  const safeDays = Math.max(1, Math.min(31, Math.round(days)));
  const counts = new Map<string, number>();
  for (const stage of goal.stages) {
    for (const item of stage.items) {
      if (!item.done || !item.completedAt) {
        continue;
      }
      const date = toLocalDateString(new Date(item.completedAt));
      counts.set(date, (counts.get(date) ?? 0) + 1);
    }
  }
  const result: LearningDayCount[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setDate(date.getDate() - offset);
    const key = toLocalDateString(date);
    result.push({
      date: key,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      count: counts.get(key) ?? 0,
    });
  }
  return result;
}

export function getDaysUntil(targetDate: string | null | undefined, now: Date = new Date()): number | null {
  if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return null;
  }
  const [year, month, day] = targetDate.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (Number.isNaN(target) || Number.isNaN(today)) {
    return null;
  }
  return Math.round((target - today) / 86400000);
}

function normalizedKey(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function buildPlanStages(plan: LearningPlan, now: Date): LearningStage[] {
  const timestamp = now.toISOString();
  return plan.stages.slice(0, LEARNING_STAGE_LIMIT).map((stage) => {
    const items: LearningItem[] = [];
    const seen = new Set<string>();
    for (const itemTitle of stage.items) {
      const title = trimToLength(itemTitle, LEARNING_ITEM_TITLE_MAX_LENGTH);
      const key = normalizedKey(title);
      if (title.length === 0 || seen.has(key) || items.length >= LEARNING_ITEM_LIMIT) {
        continue;
      }
      seen.add(key);
      items.push({
        id: createId('item'),
        title,
        done: false,
        completedAt: null,
        createdAt: timestamp,
      });
    }
    return {
      id: createId('stage'),
      title: trimToLength(stage.title, LEARNING_STAGE_TITLE_MAX_LENGTH),
      items,
    };
  });
}

export function applyLearningPlan(
  goal: LearningGoal,
  plan: LearningPlan,
  mode: PlanApplyMode,
  now: Date = new Date(),
): LearningGoal {
  if (mode === 'replace') {
    return withStages(goal, buildPlanStages(plan, now), now);
  }
  const stages = goal.stages.map((stage) => ({ ...stage, items: [...stage.items] }));
  for (const planStage of plan.stages) {
    const stageTitle = trimToLength(planStage.title, LEARNING_STAGE_TITLE_MAX_LENGTH);
    const stageKey = normalizedKey(stageTitle);
    if (stageTitle.length === 0) {
      continue;
    }
    let target = stages.find((stage) => normalizedKey(stage.title) === stageKey);
    if (!target) {
      if (stages.length >= LEARNING_STAGE_LIMIT) {
        continue;
      }
      target = { id: createId('stage'), title: stageTitle, items: [] };
      stages.push(target);
    }
    const existing = new Set(target.items.map((item) => normalizedKey(item.title)));
    for (const itemTitle of planStage.items) {
      const title = trimToLength(itemTitle, LEARNING_ITEM_TITLE_MAX_LENGTH);
      const key = normalizedKey(title);
      if (title.length === 0 || existing.has(key) || target.items.length >= LEARNING_ITEM_LIMIT) {
        continue;
      }
      existing.add(key);
      target.items.push({
        id: createId('item'),
        title,
        done: false,
        completedAt: null,
        createdAt: now.toISOString(),
      });
    }
  }
  return withStages(goal, stages, now);
}

export function getVisibleGoals(goals: readonly LearningGoal[]): LearningGoal[] {
  return goals.slice(0, LEARNING_GOAL_LIMIT);
}