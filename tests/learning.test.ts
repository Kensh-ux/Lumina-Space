import { describe, expect, it } from 'vitest';
import {
  addLearningItem,
  addLearningStage,
  applyLearningPlan,
  createLearningGoal,
  deleteLearningItem,
  deleteLearningStage,
  getDaysUntil,
  getLearningProgress,
  getNextLearningItems,
  getRecentCompletionCounts,
  getStageProgress,
  getVisibleGoals,
  renameLearningItem,
  renameLearningStage,
  toggleLearningItem,
  updateLearningGoal,
} from '../src/features/learning/learning';
import type { LearningGoal } from '../src/lib/types';

const NOW = new Date('2026-11-29T08:00:00.000Z');

function makeGoal(): LearningGoal {
  const goal = createLearningGoal({ title: '考研数学', targetDate: '2026-12-20' }, NOW);
  if (!goal) {
    throw new Error('goal should be created');
  }
  return goal;
}

function addItem(goal: LearningGoal, stageId: string, title: string, now = NOW): LearningGoal {
  return addLearningItem(goal, stageId, title, now);
}

describe('learning goals', () => {
  it('trims and limits goal fields, and rejects empty titles', () => {
    const goal = createLearningGoal(
      {
        title: '  考研数学  ',
        description: `  ${'基'.repeat(600)}  `,
        targetDate: '2026-12-20',
      },
      NOW,
    );
    expect(goal).not.toBeNull();
    expect(goal?.title).toBe('考研数学');
    expect(goal?.description).toHaveLength(500);
    expect(goal?.targetDate).toBe('2026-12-20');
    expect(goal?.stages).toEqual([]);
    expect(goal?.createdAt).toBe(NOW.toISOString());
    expect(goal?.updatedAt).toBe(NOW.toISOString());
    expect(createLearningGoal({ title: '   ' }, NOW)).toBeNull();
  });

  it('caps a goal title at 80 characters', () => {
    const goal = createLearningGoal({ title: 'a'.repeat(100) }, NOW);
    expect(goal?.title).toHaveLength(80);
  });

  it('updates fields and clears optional values', () => {
    const goal = makeGoal();
    const next = updateLearningGoal(
      goal,
      { title: '  新目标  ', description: '  说明  ', targetDate: null },
      new Date('2026-11-30T08:00:00.000Z'),
    );
    expect(next.title).toBe('新目标');
    expect(next.description).toBe('说明');
    expect(next.targetDate).toBeUndefined();
    expect(next.updatedAt).toBe('2026-11-30T08:00:00.000Z');
    expect(updateLearningGoal(goal, { title: '  ' }, NOW).title).toBe('考研数学');
  });

  it('adds, renames and deletes stages and items', () => {
    let goal = addLearningStage(makeGoal(), '  高等数学  ', NOW);
    expect(goal.stages).toHaveLength(1);
    expect(goal.stages[0].title).toBe('高等数学');
    const stageId = goal.stages[0].id;

    goal = addItem(goal, stageId, '  极限  ', new Date('2026-11-29T09:00:00.000Z'));
    expect(goal.stages[0].items).toHaveLength(1);
    expect(goal.stages[0].items[0].title).toBe('极限');
    const itemId = goal.stages[0].items[0].id;

    goal = renameLearningStage(goal, stageId, '高数基础', NOW);
    expect(goal.stages[0].title).toBe('高数基础');
    goal = renameLearningItem(goal, stageId, itemId, '极限与连续', NOW);
    expect(goal.stages[0].items[0].title).toBe('极限与连续');

    goal = deleteLearningItem(goal, stageId, itemId, NOW);
    expect(goal.stages[0].items).toHaveLength(0);
    goal = deleteLearningStage(goal, stageId, NOW);
    expect(goal.stages).toHaveLength(0);
  });

  it('ignores blank names and missing targets', () => {
    const goal = makeGoal();
    expect(addLearningStage(goal, '   ', NOW)).toBe(goal);
    const withStage = addLearningStage(goal, '阶段', NOW);
    expect(addLearningItem(withStage, 'missing', '任务', NOW).stages).toEqual(withStage.stages);
    expect(addLearningItem(withStage, withStage.stages[0].id, '   ', NOW)).toBe(withStage);
  });

  it('toggles completion and records the completion timestamp', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    goal = addItem(goal, goal.stages[0].id, '任务');
    const stageId = goal.stages[0].id;
    const itemId = goal.stages[0].items[0].id;

    goal = toggleLearningItem(goal, stageId, itemId, new Date('2026-11-29T10:00:00.000Z'));
    expect(goal.stages[0].items[0].done).toBe(true);
    expect(goal.stages[0].items[0].completedAt).toBe('2026-11-29T10:00:00.000Z');

    goal = toggleLearningItem(goal, stageId, itemId, new Date('2026-11-29T11:00:00.000Z'));
    expect(goal.stages[0].items[0].done).toBe(false);
    expect(goal.stages[0].items[0].completedAt).toBeNull();
  });

  it('computes goal and stage progress', () => {
    let goal = addLearningStage(makeGoal(), '高数', NOW);
    const stage1 = goal.stages[0].id;
    goal = addItem(goal, stage1, '极限');
    goal = addItem(goal, stage1, '导数');
    goal = addLearningStage(goal, '线代', NOW);
    const stage2 = goal.stages[1].id;
    goal = addItem(goal, stage2, '矩阵');
    goal = toggleLearningItem(goal, stage1, goal.stages[0].items[0].id, NOW);

    expect(getLearningProgress(goal)).toEqual({ done: 1, total: 3, percent: 33 });
    expect(getStageProgress(goal)).toEqual([
      { stageId: stage1, stageTitle: '高数', done: 1, total: 2, percent: 50 },
      { stageId: stage2, stageTitle: '线代', done: 0, total: 1, percent: 0 },
    ]);
    expect(getLearningProgress(makeGoal())).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it('returns the next pending items in order, up to the limit', () => {
    let goal = addLearningStage(makeGoal(), '第一阶段', NOW);
    const first = goal.stages[0].id;
    goal = addItem(goal, first, '一');
    goal = addItem(goal, first, '二');
    goal = toggleLearningItem(goal, first, goal.stages[0].items[0].id, NOW);
    goal = addLearningStage(goal, '第二阶段', NOW);
    const second = goal.stages[1].id;
    goal = addItem(goal, second, '三');
    goal = addItem(goal, second, '四');

    const next = getNextLearningItems(goal, 2);
    expect(next.map((entry) => entry.item.title)).toEqual(['二', '三']);
    expect(next[0].stageTitle).toBe('第一阶段');
  });

  it('counts completions for the last seven local days', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    const stageId = goal.stages[0].id;
    goal = addItem(goal, stageId, '一');
    goal = addItem(goal, stageId, '二');
    goal = addItem(goal, stageId, '三');
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[0].id, new Date(2026, 10, 28, 12));
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[1].id, new Date(2026, 10, 29, 12));

    const counts = getRecentCompletionCounts(goal, 7, new Date(2026, 10, 29, 18));
    expect(counts).toHaveLength(7);
    expect(counts.at(-1)).toMatchObject({ label: '11/29', count: 1 });
    expect(counts.at(-2)).toMatchObject({ label: '11/28', count: 1 });
  });

  it('computes days until a local target date', () => {
    expect(getDaysUntil('2026-12-20', new Date(2026, 10, 29, 23))).toBe(21);
    expect(getDaysUntil('2026-11-29', new Date(2026, 10, 29, 1))).toBe(0);
    expect(getDaysUntil('not-a-date', NOW)).toBeNull();
    expect(getDaysUntil(undefined, NOW)).toBeNull();
  });

  it('merges a generated plan without losing completed work', () => {
    let goal = addLearningStage(makeGoal(), '高数', NOW);
    const mathStage = goal.stages[0].id;
    goal = addItem(goal, mathStage, '极限');
    goal = toggleLearningItem(goal, mathStage, goal.stages[0].items[0].id, NOW);

    const next = applyLearningPlan(
      goal,
      {
        summary: '按章节推进',
        stages: [
          { title: '高数', items: ['极限', '导数'] },
          { title: '线代', items: ['矩阵'] },
        ],
      },
      'merge',
      new Date('2026-11-30T08:00:00.000Z'),
    );

    expect(next.stages).toHaveLength(2);
    expect(next.stages[0].items.map((item) => item.title)).toEqual(['极限', '导数']);
    expect(next.stages[0].items[0].done).toBe(true);
    expect(next.stages[1].title).toBe('线代');
    expect(getLearningProgress(next)).toEqual({ done: 1, total: 3, percent: 33 });
  });

  it('replaces a plan and resets progress from scratch', () => {
    let goal = addLearningStage(makeGoal(), '旧阶段', NOW);
    goal = addItem(goal, goal.stages[0].id, '旧任务');
    goal = toggleLearningItem(goal, goal.stages[0].id, goal.stages[0].items[0].id, NOW);

    const next = applyLearningPlan(
      goal,
      {
        summary: '',
        stages: [{ title: '新阶段', items: ['A', 'a', ' B ', 'B'] }],
      },
      'replace',
      NOW,
    );

    expect(next.stages).toHaveLength(1);
    expect(next.stages[0].title).toBe('新阶段');
    expect(next.stages[0].items.map((item) => item.title)).toEqual(['A', 'B']);
    expect(next.stages[0].items.every((item) => !item.done)).toBe(true);
    expect(getLearningProgress(next)).toEqual({ done: 0, total: 2, percent: 0 });
  });

  it('only exposes the goal limit', () => {
    const goals = Array.from({ length: 60 }, () => makeGoal());
    expect(getVisibleGoals(goals)).toHaveLength(50);
  });
});