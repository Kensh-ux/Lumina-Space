export type MoodId = 'positive' | 'neutral' | 'negative';

export const MOOD_IDS: readonly MoodId[] = ['positive', 'neutral', 'negative'];

/** 按场景保存的自定义背景（data URL）；缺少某个场景表示仍用原场景。 */
export type CustomBackgrounds = Partial<Record<MoodId, string>>;

export const STORAGE_KEY = 'lumina:data';
export const THEME_KEY = 'lumina:theme';

export type TaskPriority = 1 | 2 | 3;

export const TASK_PRIORITIES: readonly TaskPriority[] = [1, 2, 3];

export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
  completedAt: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  description?: string;
  dueTime?: string | null;
}

export const TASK_DESCRIPTION_MAX_LENGTH = 500;

export interface MoodEntry {
  id: string;
  mood: MoodId;
  at: string;
}

export interface FocusSession {
  id: string;
  durationSec: number;
  completedAt: string;
}

export interface MoodNote {
  id: string;
  emotion: string;
  content: string;
  score: number;
  createdAt: string;
  /** 最近一次编辑保存的时间；创建时不写。 */
  updatedAt?: string;
}

export interface LearningItem {
  id: string;
  title: string;
  done: boolean;
  completedAt: string | null;
  createdAt: string;
  /** 最近一次「已复习」时间；从未复习过为 null / 缺省。 */
  reviewedAt?: string | null;
}

export interface LearningStage {
  id: string;
  title: string;
  items: LearningItem[];
}

export type LearningGoalKind =
  | 'exam'
  | 'skill'
  | 'reading'
  | 'sprint'
  | 'course'
  | 'custom';

export const LEARNING_GOAL_KINDS: readonly LearningGoalKind[] = [
  'exam',
  'skill',
  'reading',
  'sprint',
  'course',
  'custom',
];

export const LEARNING_EXAM_MIN_STAGES = 2;
export const LEARNING_REVIEW_INTERVAL_DAYS = 7;
export const LEARNING_READING_PAGE_MAX = 10000;
export const LEARNING_READING_NOTE_LIMIT = 200;
export const LEARNING_READING_NOTE_MAX_LENGTH = 500;
export const LEARNING_SPRINT_MOCK_LIMIT = 50;
export const LEARNING_SPRINT_SCORE_MAX = 1000;

export interface ReadingNote {
  id: string;
  text: string;
  page?: number | null;
  createdAt: string;
}

export interface ReadingState {
  totalPages: number;
  currentPage: number;
  notes: ReadingNote[];
}

export interface SprintMockScore {
  id: string;
  score: number;
  /** YYYY-MM-DD（本地日期）。 */
  date: string;
}

export interface SprintState {
  targetScore: number | null;
  mockScores: SprintMockScore[];
}

export interface LearningGoal {
  id: string;
  title: string;
  description?: string;
  targetDate?: string | null;
  kind: LearningGoalKind;
  stages: LearningStage[];
  reading?: ReadingState;
  sprint?: SprintState;
  createdAt: string;
  updatedAt: string;
}

export const MOOD_LOG_LIMIT = 365;
export const FOCUS_SESSION_LIMIT = 500;
export const MIN_FOCUS_SESSION_SECONDS = 60;
export const MOOD_NOTE_LIMIT = 500;
export const MOOD_NOTE_SCORE_MIN = -724;
export const MOOD_NOTE_SCORE_MAX = 597;
export const MOOD_NOTE_EMOTION_MAX_LENGTH = 16;
export const MOOD_NOTE_CONTENT_MAX_LENGTH = 500;
export const LEARNING_GOAL_LIMIT = 50;
export const LEARNING_STAGE_LIMIT = 40;
export const LEARNING_ITEM_LIMIT = 200;
export const LEARNING_GOAL_TITLE_MAX_LENGTH = 80;
export const LEARNING_GOAL_DESCRIPTION_MAX_LENGTH = 500;
export const LEARNING_STAGE_TITLE_MAX_LENGTH = 80;
export const LEARNING_ITEM_TITLE_MAX_LENGTH = 160;

export function isValidPriority(value: unknown): value is TaskPriority {
  return value === 1 || value === 2 || value === 3;
}

export function isValidDueDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}

export function isValidDueTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isTask(value: unknown): value is Task {
  return normalizeTask(value) !== null;
}

// 核心字段坏 → null（整包 invalid）；可选字段坏 → 清理后保留任务。
export function normalizeTask(value: unknown): Task | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const task = value as Record<string, unknown>;
  const coreValid =
    typeof task.id === 'string' &&
    task.id.length > 0 &&
    typeof task.title === 'string' &&
    task.title.trim().length > 0 &&
    typeof task.done === 'boolean' &&
    typeof task.createdAt === 'string' &&
    !Number.isNaN(Date.parse(task.createdAt)) &&
    (task.completedAt === null || typeof task.completedAt === 'string');
  if (!coreValid) {
    return null;
  }
  const normalized: Task = {
    id: task.id as string,
    title: task.title as string,
    done: task.done as boolean,
    createdAt: task.createdAt as string,
    completedAt: task.completedAt as string | null,
  };
  if (isValidPriority(task.priority)) {
    normalized.priority = task.priority;
  }
  if (task.dueDate === null) {
    normalized.dueDate = null;
  } else if (isValidDueDate(task.dueDate)) {
    normalized.dueDate = task.dueDate;
  } else if (task.dueDate !== undefined) {
    normalized.dueDate = null;
  }
  if (typeof task.description === 'string') {
    const description = task.description.trim().slice(0, TASK_DESCRIPTION_MAX_LENGTH);
    if (description.length > 0) {
      normalized.description = description;
    }
  }
  if (normalized.dueDate && isValidDueTime(task.dueTime)) {
    normalized.dueTime = task.dueTime;
  }
  return normalized;
}

export function clampMoodScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(MOOD_NOTE_SCORE_MAX, Math.max(MOOD_NOTE_SCORE_MIN, Math.round(value)));
}

// 核心字段坏 → null（逐条丢弃）；emotion/content 去空白并截断，score 钳到范围内。
export function normalizeMoodNote(value: unknown): MoodNote | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const note = value as Record<string, unknown>;
  if (typeof note.id !== 'string' || note.id.length === 0) {
    return null;
  }
  if (typeof note.emotion !== 'string' || typeof note.content !== 'string') {
    return null;
  }
  const emotion = Array.from(note.emotion.trim())
    .slice(0, MOOD_NOTE_EMOTION_MAX_LENGTH)
    .join('');
  const content = Array.from(note.content.trim())
    .slice(0, MOOD_NOTE_CONTENT_MAX_LENGTH)
    .join('');
  if (emotion.length === 0 || content.length === 0) {
    return null;
  }
  if (typeof note.score !== 'number' || !Number.isFinite(note.score)) {
    return null;
  }
  if (typeof note.createdAt !== 'string' || Number.isNaN(Date.parse(note.createdAt))) {
    return null;
  }
  const normalized: MoodNote = {
    id: note.id,
    emotion,
    content,
    score: clampMoodScore(note.score),
    createdAt: note.createdAt,
  };
  // 旧数据没有 updatedAt；非法值直接丢弃，不影响其余字段。
  if (
    typeof note.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(note.updatedAt))
  ) {
    normalized.updatedAt = note.updatedAt;
  }
  return normalized;
}

function trimToLength(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

export function normalizeLearningItem(value: unknown): LearningItem | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || item.id.length === 0) {
    return null;
  }
  if (typeof item.title !== 'string') {
    return null;
  }
  const title = trimToLength(item.title, LEARNING_ITEM_TITLE_MAX_LENGTH);
  if (title.length === 0) {
    return null;
  }
  if (typeof item.done !== 'boolean') {
    return null;
  }
  if (typeof item.createdAt !== 'string' || Number.isNaN(Date.parse(item.createdAt))) {
    return null;
  }
  return {
    id: item.id,
    title,
    done: item.done,
    completedAt:
      typeof item.completedAt === 'string' && !Number.isNaN(Date.parse(item.completedAt))
        ? item.completedAt
        : null,
    createdAt: item.createdAt,
    reviewedAt:
      typeof item.reviewedAt === 'string' && !Number.isNaN(Date.parse(item.reviewedAt))
        ? item.reviewedAt
        : null,
  };
}

export function normalizeLearningStage(value: unknown): LearningStage | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const stage = value as Record<string, unknown>;
  if (typeof stage.id !== 'string' || stage.id.length === 0) {
    return null;
  }
  if (typeof stage.title !== 'string') {
    return null;
  }
  const title = trimToLength(stage.title, LEARNING_STAGE_TITLE_MAX_LENGTH);
  if (title.length === 0) {
    return null;
  }
  const items: LearningItem[] = [];
  const seenItemIds = new Set<string>();
  if (Array.isArray(stage.items)) {
    for (const value of stage.items) {
      const item = normalizeLearningItem(value);
      if (item && !seenItemIds.has(item.id)) {
        seenItemIds.add(item.id);
        items.push(item);
      }
    }
  }
  return {
    id: stage.id,
    title,
    items: items.slice(0, LEARNING_ITEM_LIMIT),
  };
}

export function isLearningGoalKind(value: unknown): value is LearningGoalKind {
  return (
    typeof value === 'string' &&
    (LEARNING_GOAL_KINDS as readonly string[]).includes(value)
  );
}

function normalizeReadingNote(value: unknown, totalPages: number): ReadingNote | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const note = value as Record<string, unknown>;
  if (typeof note.id !== 'string' || note.id.length === 0) {
    return null;
  }
  if (typeof note.text !== 'string') {
    return null;
  }
  const text = trimToLength(note.text, LEARNING_READING_NOTE_MAX_LENGTH);
  if (text.length === 0) {
    return null;
  }
  if (typeof note.createdAt !== 'string' || Number.isNaN(Date.parse(note.createdAt))) {
    return null;
  }
  return {
    id: note.id,
    text,
    page:
      typeof note.page === 'number' &&
      Number.isInteger(note.page) &&
      note.page >= 0 &&
      note.page <= totalPages
        ? note.page
        : null,
    createdAt: note.createdAt,
  };
}

function normalizeReadingState(value: unknown): ReadingState | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const reading = value as Record<string, unknown>;
  if (
    typeof reading.totalPages !== 'number' ||
    !Number.isInteger(reading.totalPages) ||
    reading.totalPages < 1 ||
    reading.totalPages > LEARNING_READING_PAGE_MAX
  ) {
    return null;
  }
  if (
    typeof reading.currentPage !== 'number' ||
    !Number.isInteger(reading.currentPage) ||
    reading.currentPage < 0 ||
    reading.currentPage > reading.totalPages
  ) {
    return null;
  }
  const totalPages = reading.totalPages;
  const notes: ReadingNote[] = [];
  const seenNoteIds = new Set<string>();
  if (Array.isArray(reading.notes)) {
    for (const entry of reading.notes) {
      const note = normalizeReadingNote(entry, totalPages);
      if (note && !seenNoteIds.has(note.id)) {
        seenNoteIds.add(note.id);
        notes.push(note);
      }
    }
  }
  return {
    totalPages,
    currentPage: reading.currentPage,
    notes: notes.slice(0, LEARNING_READING_NOTE_LIMIT),
  };
}

function normalizeSprintMockScore(value: unknown): SprintMockScore | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const mock = value as Record<string, unknown>;
  if (typeof mock.id !== 'string' || mock.id.length === 0) {
    return null;
  }
  if (
    typeof mock.score !== 'number' ||
    !Number.isFinite(mock.score) ||
    mock.score < 0 ||
    mock.score > LEARNING_SPRINT_SCORE_MAX
  ) {
    return null;
  }
  if (!isValidDueDate(mock.date)) {
    return null;
  }
  return { id: mock.id, score: Math.round(mock.score), date: mock.date };
}

function normalizeSprintState(value: unknown): SprintState | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const sprint = value as Record<string, unknown>;
  let targetScore: number | null = null;
  if (
    typeof sprint.targetScore === 'number' &&
    Number.isFinite(sprint.targetScore) &&
    sprint.targetScore >= 0 &&
    sprint.targetScore <= LEARNING_SPRINT_SCORE_MAX
  ) {
    targetScore = Math.round(sprint.targetScore);
  }
  const mockScores: SprintMockScore[] = [];
  const seenMockIds = new Set<string>();
  if (Array.isArray(sprint.mockScores)) {
    for (const entry of sprint.mockScores) {
      const mock = normalizeSprintMockScore(entry);
      if (mock && !seenMockIds.has(mock.id)) {
        seenMockIds.add(mock.id);
        mockScores.push(mock);
      }
    }
  }
  return {
    targetScore,
    mockScores: mockScores.slice(0, LEARNING_SPRINT_MOCK_LIMIT),
  };
}

export function normalizeLearningGoal(value: unknown): LearningGoal | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const goal = value as Record<string, unknown>;
  if (typeof goal.id !== 'string' || goal.id.length === 0) {
    return null;
  }
  if (typeof goal.title !== 'string') {
    return null;
  }
  const title = trimToLength(goal.title, LEARNING_GOAL_TITLE_MAX_LENGTH);
  if (title.length === 0) {
    return null;
  }
  if (typeof goal.createdAt !== 'string' || Number.isNaN(Date.parse(goal.createdAt))) {
    return null;
  }
  const stages: LearningStage[] = [];
  const seenStageIds = new Set<string>();
  if (Array.isArray(goal.stages)) {
    for (const value of goal.stages) {
      const stage = normalizeLearningStage(value);
      if (stage && !seenStageIds.has(stage.id)) {
        seenStageIds.add(stage.id);
        stages.push(stage);
      }
    }
  }
  const normalized: LearningGoal = {
    id: goal.id,
    title,
    kind: isLearningGoalKind(goal.kind) ? goal.kind : 'custom',
    stages: stages.slice(0, LEARNING_STAGE_LIMIT),
    createdAt: goal.createdAt,
    updatedAt:
      typeof goal.updatedAt === 'string' && !Number.isNaN(Date.parse(goal.updatedAt))
        ? goal.updatedAt
        : goal.createdAt,
  };
  if (typeof goal.description === 'string') {
    const description = trimToLength(goal.description, LEARNING_GOAL_DESCRIPTION_MAX_LENGTH);
    if (description.length > 0) {
      normalized.description = description;
    }
  }
  if (goal.targetDate === null) {
    normalized.targetDate = null;
  } else if (isValidDueDate(goal.targetDate)) {
    normalized.targetDate = goal.targetDate;
  }
  const reading = normalizeReadingState(goal.reading);
  if (reading) {
    normalized.reading = reading;
  }
  const sprint = normalizeSprintState(goal.sprint);
  if (sprint) {
    normalized.sprint = sprint;
  }
  return normalized;
}

export function normalizeLearningGoals(value: unknown): LearningGoal[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const goals: LearningGoal[] = [];
  const seenIds = new Set<string>();
  for (const entry of value) {
    const goal = normalizeLearningGoal(entry);
    if (goal && !seenIds.has(goal.id)) {
      seenIds.add(goal.id);
      goals.push(goal);
    }
  }
  return goals.slice(0, LEARNING_GOAL_LIMIT);
}

export interface AppDataV1 {
  schemaVersion: 1;
  tasks: Task[];
  mood: {
    current: MoodId;
    updatedAt: string;
  };
  moodLog?: MoodEntry[];
  focusSessions?: FocusSession[];
  moodNotes?: MoodNote[];
  customBackgrounds?: CustomBackgrounds;
  learningGoals?: LearningGoal[];
}
