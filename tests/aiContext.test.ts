import { describe, expect, it } from 'vitest';
import { toLocalDateString } from '../src/lib/date';
import type { FocusSession, LearningGoal, Task } from '../src/lib/types';
import {
  addLearningItem,
  addLearningStage,
  createLearningGoal,
  toggleLearningItem,
} from '../src/features/learning/learning';
import {
  buildLearningContext,
  describeContextSummary,
} from '../src/features/learning/aiContext';

const NOW = new Date('2026-11-29T08:00:00.000Z');

function offsetDate(days: number): string {
  const date = new Date(NOW);
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

function makeGoal(): LearningGoal {
  const goal = createLearningGoal(
    { title: '408 考研', description: '基础阶段', targetDate: offsetDate(21), kind: 'exam' },
    NOW,
  );
  if (!goal) {
    throw new Error('goal should be created');
  }
  let next = addLearningStage(goal, '数据结构', NOW);
  next = addLearningStage(next, '操作系统', NOW);
  next = addLearningItem(next, next.stages[0].id, '线性表', NOW);
  next = addLearningItem(next, next.stages[0].id, '树与图', NOW);
  next = toggleLearningItem(next, next.stages[0].id, next.stages[0].items[0].id, NOW);
  return next;
}

const TASKS: Task[] = [
  {
    id: 'task-1',
    title: '交实验报告',
    done: false,
    createdAt: NOW.toISOString(),
    completedAt: null,
    priority: 1,
    dueDate: offsetDate(0),
    dueTime: '18:00',
  },
  {
    id: 'task-2',
    title: '复习线代',
    done: false,
    createdAt: NOW.toISOString(),
    completedAt: null,
    priority: 2,
    dueDate: offsetDate(3),
  },
  {
    id: 'task-3',
    title: '整理笔记',
    done: true,
    createdAt: NOW.toISOString(),
    completedAt: NOW.toISOString(),
  },
];

const FOCUS: FocusSession[] = [{ id: 'focus-1', durationSec: 1500, completedAt: NOW.toISOString() }];

describe('learning context snapshot', () => {
  it('describes the focused goal, todos and review queue', () => {
    const goal = makeGoal();
    const snapshot = buildLearningContext(
      { goals: [goal], tasks: TASKS, focusSessions: FOCUS, mood: 'positive', now: NOW },
      goal.id,
      NOW,
    );

    expect(snapshot.text).toContain('[聚焦任务]');
    expect(snapshot.text).toContain('408 考研');
    expect(snapshot.text).toContain('大目标 · 多科目');
    expect(snapshot.text).toContain('线性表');
    expect(snapshot.text).toContain('树与图');
    expect(snapshot.text).toContain('待复习');
    expect(snapshot.text).toContain('交实验报告');
    expect(snapshot.text).toContain('未来 7 天');
    expect(snapshot.text).toContain('今日专注：1 次 / 25 分钟');
    expect(snapshot.text).toContain('普通待办：未完成 2 个');
    expect(snapshot.summary).toMatchObject({
      focusTitle: '408 考研',
      goalCount: 1,
      openTasks: 2,
      reviewCount: 1,
      readingLabel: null,
      sprintLabel: null,
    });
    expect(describeContextSummary(snapshot.summary)).toBe(
      '1 个长期任务 · 2 个待办 · 2 个 7 天内到期 · 1 条待复习',
    );
  });

  it('lists all goals when no focus is selected', () => {
    const goal = makeGoal();
    const snapshot = buildLearningContext(
      { goals: [goal], tasks: TASKS, focusSessions: [], mood: 'neutral', now: NOW },
      null,
      NOW,
    );
    expect(snapshot.text).toContain('[长期任务概览]');
    expect(snapshot.text).toContain('408 考研');
    expect(snapshot.text).toContain('下一项：数据结构 / 树与图');
    expect(snapshot.summary.focusTitle).toBeNull();
  });

  it('handles users without goals and stays empty-safe', () => {
    const snapshot = buildLearningContext(
      { goals: [], tasks: [], focusSessions: [], mood: 'negative', now: NOW },
      null,
      NOW,
    );
    expect(snapshot.text).toContain('用户还没有创建长期任务。');
    expect(snapshot.text).toContain('没有未完成的普通待办。');
    expect(snapshot.summary).toMatchObject({
      focusTitle: null,
      goalCount: 0,
      openTasks: 0,
      dueSoon: 0,
      reviewCount: 0,
    });
  });

  it('includes reading progress and daily pace for reading goals', () => {
    const goal = createLearningGoal(
      { title: '地下室手记', kind: 'reading', readingTotalPages: 140, targetDate: offsetDate(7) },
      NOW,
    );
    if (!goal?.reading) {
      throw new Error('reading goal should be created');
    }
    const readingGoal: LearningGoal = {
      ...goal,
      reading: { ...goal.reading, currentPage: 60 },
    };
    const snapshot = buildLearningContext(
      { goals: [readingGoal], tasks: [], focusSessions: [], mood: 'neutral', now: NOW },
      readingGoal.id,
      NOW,
    );
    expect(snapshot.text).toContain('阅读：60/140 页');
    expect(snapshot.text).toContain('每天约读 12 页');
    expect(snapshot.summary.readingLabel).toBe('60/140 页');
  });

  it('caps a very large snapshot instead of sending everything', () => {
    const goal = makeGoal();
    const huge: LearningGoal = {
      ...goal,
      stages: Array.from({ length: 12 }, (_, stageIndex) => ({
        id: `stage-${stageIndex}`,
        title: `阶段 ${stageIndex}`,
        items: Array.from({ length: 15 }, (_, itemIndex) => ({
          id: `item-${stageIndex}-${itemIndex}`,
          title: `条目 ${stageIndex}-${itemIndex} ${'很长的任务名'.repeat(5)}`,
          done: false,
          completedAt: null,
          createdAt: NOW.toISOString(),
        })),
      })),
    };
    const snapshot = buildLearningContext(
      { goals: [huge], tasks: TASKS, focusSessions: FOCUS, mood: 'neutral', now: NOW },
      huge.id,
      NOW,
    );
    expect(Array.from(snapshot.text).length).toBeLessThanOrEqual(6020);
    expect(snapshot.text).toContain('数据快照已截断');
  });
});
