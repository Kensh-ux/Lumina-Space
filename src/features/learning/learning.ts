import { toLocalDateString } from '../../lib/date';
import {
  LEARNING_EXAM_MIN_STAGES,
  LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  LEARNING_GOAL_LIMIT,
  LEARNING_GOAL_TITLE_MAX_LENGTH,
  LEARNING_ITEM_LIMIT,
  LEARNING_ITEM_TITLE_MAX_LENGTH,
  LEARNING_READING_NOTE_LIMIT,
  LEARNING_READING_NOTE_MAX_LENGTH,
  LEARNING_READING_PAGE_MAX,
  LEARNING_REVIEW_INTERVAL_DAYS,
  LEARNING_SPRINT_MOCK_LIMIT,
  LEARNING_SPRINT_SCORE_MAX,
  LEARNING_STAGE_LIMIT,
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  isValidDueDate,
  type LearningGoal,
  type LearningGoalKind,
  type LearningItem,
  type LearningStage,
  type ReadingNote,
  type ReadingState,
  type SprintMockScore,
  type SprintState,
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
  kind?: LearningGoalKind;
  readingTotalPages?: number | null;
  sprintTargetScore?: number | null;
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
    kind: input.kind ?? 'custom',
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
  if (goal.kind === 'reading' && input.readingTotalPages != null) {
    const reading = createReadingState(input.readingTotalPages);
    if (reading) {
      goal.reading = reading;
    }
  }
  if (goal.kind === 'sprint') {
    goal.sprint = createSprintState(input.sprintTargetScore ?? null);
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
  if (goal.kind === 'reading' && input.readingTotalPages != null) {
    const reading = createReadingState(input.readingTotalPages);
    if (reading) {
      next.reading = goal.reading
        ? {
            ...goal.reading,
            totalPages: reading.totalPages,
            currentPage: Math.min(goal.reading.currentPage, reading.totalPages),
          }
        : reading;
    }
  }
  if (goal.kind === 'sprint' && input.sprintTargetScore !== undefined) {
    next.sprint = goal.sprint
      ? { ...goal.sprint, targetScore: clampSprintScore(input.sprintTargetScore) }
      : createSprintState(input.sprintTargetScore);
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
  if (goal.kind === 'exam' && goal.stages.length <= LEARNING_EXAM_MIN_STAGES) {
    return goal;
  }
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
          reviewedAt: null,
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
              reviewedAt: null,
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
  const safeDays = Math.max(1, Math.min(56, Math.round(days)));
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

export interface LearningPulseDay extends LearningDayCount {
  /** 0 为空，4 为当天完成最多。 */
  level: 0 | 1 | 2 | 3 | 4;
}

export interface LearningPulse {
  days: LearningPulseDay[];
  streak: number;
  weekTotal: number;
  activeDays: number;
  maxCount: number;
}

function pulseLevel(count: number): LearningPulseDay['level'] {
  if (count <= 0) {
    return 0;
  }
  if (count === 1) {
    return 1;
  }
  if (count <= 3) {
    return 2;
  }
  if (count <= 6) {
    return 3;
  }
  return 4;
}

/**
 * 最近 N 周的完成热力数据。连续天数允许今天还没完成时从昨天开始算，
 * 避免早上打开应用就看到连续记录被清零。
 */
export function getLearningPulse(
  goal: LearningGoal,
  weeks = 8,
  now: Date = new Date(),
): LearningPulse {
  const safeWeeks = Math.max(1, Math.min(8, Math.round(weeks)));
  const days = getRecentCompletionCounts(goal, safeWeeks * 7, now).map((day) => ({
    ...day,
    level: pulseLevel(day.count),
  }));
  let streak = 0;
  for (let index = days.length - 1; index >= 0; index -= 1) {
    if (days[index].count > 0) {
      streak += 1;
    } else if (index !== days.length - 1) {
      break;
    }
  }
  const weekTotal = days
    .slice(-7)
    .reduce((total, day) => total + day.count, 0);
  return {
    days,
    streak,
    weekTotal,
    activeDays: days.filter((day) => day.count > 0).length,
    maxCount: days.reduce((max, day) => Math.max(max, day.count), 0),
  };
}

export function getDaysUntil(
  targetDate: string | null | undefined,
  now: Date = new Date(),
): number | null {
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

export function isLearningItemDueForReview(
  item: LearningItem,
  now: Date = new Date(),
  intervalDays: number = LEARNING_REVIEW_INTERVAL_DAYS,
): boolean {
  if (!item.done) {
    return false;
  }
  if (!item.reviewedAt) {
    return true;
  }
  const reviewedAt = Date.parse(item.reviewedAt);
  if (Number.isNaN(reviewedAt)) {
    return true;
  }
  const interval = Math.max(0, intervalDays) * 86400000;
  return now.getTime() - reviewedAt >= interval;
}

export function getReviewLearningItems(
  goal: LearningGoal,
  limit = 5,
  now: Date = new Date(),
): NextLearningItem[] {
  const due: NextLearningItem[] = [];
  for (const stage of goal.stages) {
    for (const item of stage.items) {
      if (isLearningItemDueForReview(item, now)) {
        due.push({ stageId: stage.id, stageTitle: stage.title, item });
      }
    }
  }
  due.sort((left, right) => {
    const leftTime = left.item.completedAt ? Date.parse(left.item.completedAt) : 0;
    const rightTime = right.item.completedAt ? Date.parse(right.item.completedAt) : 0;
    return leftTime - rightTime;
  });
  const safeLimit = Math.max(0, Math.round(limit));
  return due.slice(0, safeLimit);
}

export function markLearningItemReviewed(
  goal: LearningGoal,
  stageId: string,
  itemId: string,
  now: Date = new Date(),
): LearningGoal {
  const targetStage = goal.stages.find((stage) => stage.id === stageId);
  const targetItem = targetStage?.items.find((item) => item.id === itemId);
  if (!targetStage || !targetItem || !targetItem.done) {
    return goal;
  }
  const timestamp = now.toISOString();
  const stages = goal.stages.map((stage) =>
    stage.id === stageId
      ? {
          ...stage,
          items: stage.items.map((item) =>
            item.id === itemId ? { ...item, reviewedAt: timestamp } : item,
          ),
        }
      : stage,
  );
  return withStages(goal, stages, now);
}

export function canDeleteLearningStage(goal: LearningGoal): boolean {
  return goal.kind !== 'exam' || goal.stages.length > LEARNING_EXAM_MIN_STAGES;
}

export interface LearningReadingProgress {
  totalPages: number;
  currentPage: number;
  percent: number;
  remainingPages: number;
}

export function createReadingState(totalPages: number): ReadingState | null {
  if (!Number.isFinite(totalPages)) {
    return null;
  }
  const total = Math.round(totalPages);
  if (total < 1 || total > LEARNING_READING_PAGE_MAX) {
    return null;
  }
  return { totalPages: total, currentPage: 0, notes: [] };
}

export function getReadingProgress(goal: LearningGoal): LearningReadingProgress | null {
  const reading = goal.reading;
  if (!reading || reading.totalPages < 1) {
    return null;
  }
  const percent = Math.round((reading.currentPage / reading.totalPages) * 100);
  return {
    totalPages: reading.totalPages,
    currentPage: reading.currentPage,
    percent: Math.min(100, Math.max(0, percent)),
    remainingPages: Math.max(0, reading.totalPages - reading.currentPage),
  };
}

export function updateReadingPage(
  goal: LearningGoal,
  page: number,
  now: Date = new Date(),
): LearningGoal {
  const reading = goal.reading;
  if (!reading || !Number.isFinite(page)) {
    return goal;
  }
  const currentPage = Math.max(0, Math.min(reading.totalPages, Math.round(page)));
  return {
    ...goal,
    reading: { ...reading, currentPage },
    updatedAt: now.toISOString(),
  };
}

export function addReadingNote(
  goal: LearningGoal,
  text: string,
  page: number | null = null,
  now: Date = new Date(),
): LearningGoal {
  const reading = goal.reading;
  if (!reading || reading.notes.length >= LEARNING_READING_NOTE_LIMIT) {
    return goal;
  }
  const noteText = trimToLength(text, LEARNING_READING_NOTE_MAX_LENGTH);
  if (noteText.length === 0) {
    return goal;
  }
  let notePage: number | null = null;
  if (page !== null && Number.isFinite(page)) {
    notePage = Math.max(0, Math.min(reading.totalPages, Math.round(page)));
  }
  const note: ReadingNote = {
    id: createId('note'),
    text: noteText,
    page: notePage,
    createdAt: now.toISOString(),
  };
  return {
    ...goal,
    reading: { ...reading, notes: [...reading.notes, note] },
    updatedAt: now.toISOString(),
  };
}

export function deleteReadingNote(
  goal: LearningGoal,
  noteId: string,
  now: Date = new Date(),
): LearningGoal {
  const reading = goal.reading;
  if (!reading || !reading.notes.some((note) => note.id === noteId)) {
    return goal;
  }
  return {
    ...goal,
    reading: {
      ...reading,
      notes: reading.notes.filter((note) => note.id !== noteId),
    },
    updatedAt: now.toISOString(),
  };
}

export interface LearningSprintSummary {
  targetScore: number | null;
  latestScore: number | null;
  bestScore: number | null;
  averageScore: number | null;
  mockCount: number;
  /** 最近一次模考与目标分的差距（目标 - 最近），缺数据时为 null。 */
  gap: number | null;
}

function clampSprintScore(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  return Math.max(0, Math.min(LEARNING_SPRINT_SCORE_MAX, Math.round(value)));
}

export function createSprintState(targetScore: number | null = null): SprintState {
  return { targetScore: clampSprintScore(targetScore), mockScores: [] };
}

export function getSprintSummary(goal: LearningGoal): LearningSprintSummary | null {
  const sprint = goal.sprint;
  if (!sprint) {
    return null;
  }
  const scores = sprint.mockScores.map((mock) => mock.score);
  const latestScore = scores.length > 0 ? scores[scores.length - 1] : null;
  const bestScore = scores.length > 0 ? Math.max(...scores) : null;
  const averageScore =
    scores.length > 0
      ? Math.round(scores.reduce((total, score) => total + score, 0) / scores.length)
      : null;
  const gap =
    sprint.targetScore !== null && latestScore !== null
      ? sprint.targetScore - latestScore
      : null;
  return {
    targetScore: sprint.targetScore,
    latestScore,
    bestScore,
    averageScore,
    mockCount: scores.length,
    gap,
  };
}

export function addSprintMockScore(
  goal: LearningGoal,
  score: number,
  date: string,
  now: Date = new Date(),
): LearningGoal {
  const sprint = goal.sprint;
  if (!sprint || sprint.mockScores.length >= LEARNING_SPRINT_MOCK_LIMIT) {
    return goal;
  }
  const normalizedScore = clampSprintScore(score);
  if (
    normalizedScore === null ||
    !Number.isInteger(score) ||
    score !== normalizedScore ||
    !isValidDueDate(date)
  ) {
    return goal;
  }
  const mock: SprintMockScore = {
    id: createId('mock'),
    score: normalizedScore,
    date,
  };
  return {
    ...goal,
    sprint: { ...sprint, mockScores: [...sprint.mockScores, mock] },
    updatedAt: now.toISOString(),
  };
}

export function deleteSprintMockScore(
  goal: LearningGoal,
  mockId: string,
  now: Date = new Date(),
): LearningGoal {
  const sprint = goal.sprint;
  if (!sprint || !sprint.mockScores.some((mock) => mock.id === mockId)) {
    return goal;
  }
  return {
    ...goal,
    sprint: {
      ...sprint,
      mockScores: sprint.mockScores.filter((mock) => mock.id !== mockId),
    },
    updatedAt: now.toISOString(),
  };
}

export function setSprintTargetScore(
  goal: LearningGoal,
  targetScore: number | null,
  now: Date = new Date(),
): LearningGoal {
  const sprint = goal.sprint;
  if (!sprint) {
    return goal;
  }
  if (targetScore !== null && (!Number.isFinite(targetScore) || targetScore < 0)) {
    return goal;
  }
  return {
    ...goal,
    sprint: { ...sprint, targetScore: clampSprintScore(targetScore) },
    updatedAt: now.toISOString(),
  };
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
        reviewedAt: null,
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