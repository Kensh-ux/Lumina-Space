import { toLocalDateString } from '../../lib/date';
import { getTodayFocusStats, getTotalFocusStats } from '../../lib/data';
import type { FocusSession, LearningGoal, MoodId, Task } from '../../lib/types';
import { getLearningKindLabel } from './frameworks';
import {
  getDaysUntil,
  getLearningProgress,
  getNextLearningItems,
  getReadingProgress,
  getRecentCompletionCounts,
  getReviewLearningItems,
  getSprintSummary,
} from './learning';

export interface LearningContextInput {
  goals: readonly LearningGoal[];
  tasks: readonly Task[];
  focusSessions: readonly FocusSession[];
  mood: MoodId;
  now?: Date;
}

export interface LearningContextSummary {
  focusTitle: string | null;
  goalCount: number;
  openTasks: number;
  dueSoon: number;
  reviewCount: number;
  readingLabel: string | null;
  sprintLabel: string | null;
}

export interface LearningContextSnapshot {
  text: string;
  summary: LearningContextSummary;
}

const CONTEXT_MAX_LENGTH = 6000;
const OPEN_TASK_LIMIT = 20;
const GOAL_ITEM_LIMIT = 15;
const REVIEW_CONTEXT_LIMIT = 5;

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MOOD_LABELS: Record<MoodId, string> = {
  positive: '积极',
  neutral: '中性',
  negative: '消极',
};
const PRIORITY_LABELS: Record<number, string> = { 1: '高', 2: '中', 3: '低' };

function formatNow(now: Date): string {
  const date = toLocalDateString(now);
  return `${date} 周${WEEKDAYS[now.getDay()]} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;
}

function clampText(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

function daysLabel(goal: LearningGoal, now: Date): string {
  const days = getDaysUntil(goal.targetDate, now);
  if (days === null) {
    return goal.targetDate ? `目标日期 ${goal.targetDate}（日期无效）` : '未设目标日期';
  }
  if (days < 0) {
    return `目标日期 ${goal.targetDate}（已过 ${Math.abs(days)} 天）`;
  }
  if (days === 0) {
    return `目标日期 ${goal.targetDate}（就是今天）`;
  }
  return `目标日期 ${goal.targetDate}（还剩 ${days} 天）`;
}

function goalHeadline(goal: LearningGoal, now: Date): string {
  const progress = getLearningProgress(goal);
  const reviewCount = getReviewLearningItems(goal, Number.MAX_SAFE_INTEGER, now).length;
  return `${goal.title}（${getLearningKindLabel(goal.kind)}）${progress.percent}%（${progress.done}/${progress.total}），${daysLabel(
    goal,
    now,
  )}${reviewCount > 0 ? `，待复习 ${reviewCount} 条` : ''}`;
}

function appendItemLines(lines: string[], goal: LearningGoal): void {
  for (const stage of goal.stages.slice(0, 12)) {
    const done = stage.items.filter((item) => item.done).length;
    const percent =
      stage.items.length === 0 ? 0 : Math.round((done / stage.items.length) * 100);
    lines.push(`- ${stage.title}：${done}/${stage.items.length}（${percent}%）`);
    const visible = stage.items.slice(0, GOAL_ITEM_LIMIT);
    for (const item of visible) {
      lines.push(`  - ${item.done ? '[x]' : '[ ]'} ${item.title}`);
    }
    if (stage.items.length > visible.length) {
      lines.push(`  - …另有 ${stage.items.length - visible.length} 个条目未展开`);
    }
  }
  if (goal.stages.length > 12) {
    lines.push(`- …另有 ${goal.stages.length - 12} 个阶段未展开`);
  }
}

function appendReading(lines: string[], goal: LearningGoal, now: Date): void {
  const progress = getReadingProgress(goal);
  if (!goal.reading || !progress) {
    return;
  }
  lines.push(
    `阅读：${progress.currentPage}/${progress.totalPages} 页（${progress.percent}%），还剩 ${progress.remainingPages} 页`,
  );
  const days = getDaysUntil(goal.targetDate, now);
  if (days !== null && days > 0 && progress.remainingPages > 0) {
    lines.push(
      `按目标日期计算：每天约读 ${Math.ceil(progress.remainingPages / days)} 页，每周约读 ${Math.ceil(
        (progress.remainingPages / days) * 7,
      )} 页`,
    );
  }
  const notes = [...goal.reading.notes]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, 2);
  for (const note of notes) {
    lines.push(
      `最近感悟${note.page == null ? '' : `（第 ${note.page} 页）`}：${clampText(note.text, 80)}`,
    );
  }
}

function appendSprint(lines: string[], goal: LearningGoal): void {
  const summary = getSprintSummary(goal);
  if (!summary) {
    return;
  }
  const parts = [
    `目标分 ${summary.targetScore ?? '未设置'}`,
    `最近模考 ${summary.latestScore ?? '无'}`,
    `最佳 ${summary.bestScore ?? '无'}`,
    `共 ${summary.mockCount} 次`,
  ];
  if (summary.gap !== null) {
    parts.push(summary.gap > 0 ? `距目标还差 ${summary.gap} 分` : `已超过目标 ${Math.abs(summary.gap)} 分`);
  }
  lines.push(`冲刺：${parts.join('；')}`);
}

function taskDueLabel(task: Task): string {
  const parts: string[] = [];
  if (task.dueDate) {
    parts.push(task.dueTime ? `${task.dueDate} ${task.dueTime}` : task.dueDate);
  }
  if (task.priority) {
    parts.push(`${PRIORITY_LABELS[task.priority]}优先级`);
  }
  return parts.join(' · ');
}

function sortOpenTasks(tasks: readonly Task[]): Task[] {
  const priorityRank: Record<number, number> = { 1: 0, 2: 1, 3: 2 };
  return tasks
    .filter((task) => !task.done)
    .sort((left, right) => {
      const leftDue = left.dueDate ?? '9999-12-31';
      const rightDue = right.dueDate ?? '9999-12-31';
      if (leftDue !== rightDue) {
        return leftDue.localeCompare(rightDue);
      }
      return (priorityRank[left.priority ?? 2] ?? 1) - (priorityRank[right.priority ?? 2] ?? 1);
    });
}

function isoDateAdd(now: Date, days: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

export function buildLearningContext(
  input: LearningContextInput,
  focusGoalId: string | null = null,
  now: Date = input.now ?? new Date(),
): LearningContextSnapshot {
  const goals = input.goals;
  const focusGoal = focusGoalId
    ? goals.find((goal) => goal.id === focusGoalId) ?? null
    : null;
  const openTasks = sortOpenTasks(input.tasks);
  const today = toLocalDateString(now);
  const dueSoonEnd = isoDateAdd(now, 6);
  const dueSoonTasks = openTasks.filter(
    (task) => task.dueDate && task.dueDate >= today && task.dueDate <= dueSoonEnd,
  );
  const todayDone = input.tasks.filter(
    (task) => task.done && task.completedAt && toLocalDateString(new Date(task.completedAt)) === today,
  ).length;
  const focusToday = getTodayFocusStats(input.focusSessions, now);
  const focusTotal = getTotalFocusStats(input.focusSessions);
  const focusReviewCount = focusGoal
    ? getReviewLearningItems(focusGoal, Number.MAX_SAFE_INTEGER, now).length
    : 0;

  const lines: string[] = [
    `当前时间：${formatNow(now)}`,
    `当前情绪：${MOOD_LABELS[input.mood]}`,
    `今日专注：${focusToday.count} 次 / ${Math.round(focusToday.seconds / 60)} 分钟；累计 ${focusTotal.count} 次 / ${Math.round(
      focusTotal.seconds / 60,
    )} 分钟`,
    `普通待办：未完成 ${openTasks.length} 个；今日到期 ${
      openTasks.filter((task) => task.dueDate === today).length
    } 个；今天已完成 ${todayDone} 个`,
    `长期任务：${goals.length} 个`,
  ];

  if (focusGoal) {
    lines.push('', '[聚焦任务]', goalHeadline(focusGoal, now));
    if (focusGoal.description) {
      lines.push(`说明：${clampText(focusGoal.description, 260)}`);
    }
    if (focusGoal.stages.length > 0) {
      lines.push('阶段与小任务：');
      appendItemLines(lines, focusGoal);
    } else {
      lines.push('阶段与小任务：还没有阶段。');
    }
    appendReading(lines, focusGoal, now);
    appendSprint(lines, focusGoal);
    const reviews = getReviewLearningItems(focusGoal, REVIEW_CONTEXT_LIMIT, now);
    if (reviews.length > 0) {
      lines.push(
        `待复习（前 ${reviews.length} 条）：${reviews
          .map(
            ({ stageTitle, item }) =>
              `${stageTitle} / ${item.title}${
                item.completedAt ? `（完成于 ${item.completedAt.slice(0, 10)}）` : ''
              }`,
          )
          .join('；')}`,
      );
    }
    const week = getRecentCompletionCounts(focusGoal, 7, now);
    const weekDone = week.reduce((total, day) => total + day.count, 0);
    lines.push(`最近 7 天完成：${weekDone} 项`);
  } else if (goals.length > 0) {
    lines.push('', '[长期任务概览]');
    for (const goal of goals.slice(0, 12)) {
      const next = getNextLearningItems(goal, 1)[0];
      lines.push(
        `- ${goalHeadline(goal, now)}${next ? `；下一项：${next.stageTitle} / ${next.item.title}` : ''}`,
      );
    }
    if (goals.length > 12) {
      lines.push(`- …另有 ${goals.length - 12} 个长期任务未展开`);
    }
  } else {
    lines.push('', '[长期任务]', '用户还没有创建长期任务。');
  }

  lines.push('', '[普通待办（按截止日期）]');
  if (openTasks.length === 0) {
    lines.push('没有未完成的普通待办。');
  } else {
    for (const task of openTasks.slice(0, OPEN_TASK_LIMIT)) {
      const due = taskDueLabel(task);
      lines.push(`- [ ] ${task.title}${due ? `（${due}）` : ''}`);
    }
    if (openTasks.length > OPEN_TASK_LIMIT) {
      lines.push(`- …另有 ${openTasks.length - OPEN_TASK_LIMIT} 个未完成待办未展开`);
    }
  }

  lines.push('', '[未来 7 天规划]');
  if (dueSoonTasks.length === 0) {
    lines.push('未来 7 天没有到期的普通待办。');
  } else {
    const byDate = new Map<string, Task[]>();
    for (const task of dueSoonTasks) {
      const key = task.dueDate as string;
      byDate.set(key, [...(byDate.get(key) ?? []), task]);
    }
    for (const [date, tasks] of [...byDate.entries()].sort(([left], [right]) =>
      left.localeCompare(right),
    )) {
      lines.push(
        `- ${date}：${tasks
          .map((task) => `${task.title}${task.dueTime ? ` ${task.dueTime}` : ''}`)
          .join('；')}`,
      );
    }
  }

  let text = lines.join('\n');
  if (Array.from(text).length > CONTEXT_MAX_LENGTH) {
    text = `${Array.from(text).slice(0, CONTEXT_MAX_LENGTH).join('')}\n…（数据快照已截断）`;
  }

  return {
    text,
    summary: {
      focusTitle: focusGoal?.title ?? null,
      goalCount: goals.length,
      openTasks: openTasks.length,
      dueSoon: dueSoonTasks.length,
      reviewCount: focusReviewCount,
      readingLabel: focusGoal?.reading
        ? `${focusGoal.reading.currentPage}/${focusGoal.reading.totalPages} 页`
        : null,
      sprintLabel: focusGoal?.sprint
        ? `目标 ${focusGoal.sprint.targetScore ?? '—'} 分`
        : null,
    },
  };
}

export function describeContextSummary(summary: LearningContextSummary): string {
  const parts = [
    `${summary.goalCount} 个长期任务`,
    `${summary.openTasks} 个待办`,
    `${summary.dueSoon} 个 7 天内到期`,
  ];
  if (summary.reviewCount > 0) {
    parts.push(`${summary.reviewCount} 条待复习`);
  }
  return parts.join(' · ');
}
