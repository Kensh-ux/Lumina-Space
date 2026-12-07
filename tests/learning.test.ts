import { describe, expect, it } from 'vitest';
import {
  addLearningItem,
  addLearningStage,
  addReadingNote,
  addSprintMockScore,
  applyLearningPlan,
  canDeleteLearningStage,
  createLearningGoal,
  createReadingState,
  createSprintState,
  deleteLearningItem,
  deleteLearningStage,
  deleteReadingNote,
  deleteSprintMockScore,
  getDaysUntil,
  getLearningProgress,
  getLearningPulse,
  getNextLearningItems,
  getReadingProgress,
  getRecentCompletionCounts,
  getReviewLearningItems,
  getSprintSummary,
  getStageProgress,
  getVisibleGoals,
  isLearningItemDueForReview,
  markLearningItemReviewed,
  renameLearningItem,
  renameLearningStage,
  setSprintTargetScore,
  toggleLearningItem,
  updateLearningGoal,
  updateReadingPage,
} from '../src/features/learning/learning';
import { normalizeLearningGoal, type LearningGoal } from '../src/lib/types';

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

  it('creates blank kind-specific goals with reading pages and sprint target', () => {
    const reading = createLearningGoal(
      { title: '地下室手记', kind: 'reading', readingTotalPages: 320 },
      NOW,
    );
    expect(reading?.reading).toEqual({ totalPages: 320, currentPage: 0, notes: [] });
    expect(reading?.stages).toEqual([]);

    const sprint = createLearningGoal(
      { title: '四级冲刺', kind: 'sprint', sprintTargetScore: 500 },
      NOW,
    );
    expect(sprint?.sprint).toEqual({ targetScore: 500, mockScores: [] });
    expect(sprint?.stages).toEqual([]);

    const sprintWithoutTarget = createLearningGoal({ title: '期末冲刺', kind: 'sprint' }, NOW);
    expect(sprintWithoutTarget?.sprint).toEqual({ targetScore: null, mockScores: [] });

    const skill = createLearningGoal({ title: '学完 C++', kind: 'skill' }, NOW);
    expect(skill?.reading).toBeUndefined();
    expect(skill?.sprint).toBeUndefined();
  });

  it('updates kind-specific settings while preserving progress', () => {
    let reading = createLearningGoal(
      { title: '书', kind: 'reading', readingTotalPages: 100 },
      NOW,
    );
    if (!reading) {
      throw new Error('reading goal should be created');
    }
    reading = addReadingNote(reading, '读到一半', 50, NOW);
    reading = updateReadingPage(reading, 80, NOW);
    const resized = updateLearningGoal(reading, { title: '书', readingTotalPages: 60 }, NOW);
    expect(resized.reading).toMatchObject({
      totalPages: 60,
      currentPage: 60,
    });
    expect(resized.reading?.notes).toHaveLength(1);

    const sprint = createLearningGoal(
      { title: '四级冲刺', kind: 'sprint', sprintTargetScore: 500 },
      NOW,
    );
    if (!sprint) {
      throw new Error('sprint goal should be created');
    }
    expect(
      updateLearningGoal(sprint, { title: '四级冲刺', sprintTargetScore: 550 }, NOW).sprint
        ?.targetScore,
    ).toBe(550);
    expect(
      updateLearningGoal(sprint, { title: '四级冲刺', sprintTargetScore: null }, NOW).sprint
        ?.targetScore,
    ).toBeNull();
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

  it('builds an eight-week pulse with streak and activity totals', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    const stageId = goal.stages[0].id;
    goal = addItem(goal, stageId, '一');
    goal = addItem(goal, stageId, '二');
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[0].id, new Date(2026, 10, 28, 12));
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[1].id, new Date(2026, 10, 29, 12));

    const pulse = getLearningPulse(goal, 8, new Date(2026, 10, 29, 18));
    expect(pulse.days).toHaveLength(56);
    expect(pulse.days.at(-1)).toMatchObject({ count: 1, level: 1 });
    expect(pulse.days.at(-2)).toMatchObject({ count: 1, level: 1 });
    expect(pulse.streak).toBe(2);
    expect(pulse.weekTotal).toBe(2);
    expect(pulse.activeDays).toBe(2);
    expect(pulse.maxCount).toBe(1);
    expect(getLearningPulse(goal, 12, NOW).days).toHaveLength(56);
  });

  it('keeps the streak from yesterday when today has no completion yet', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    const stageId = goal.stages[0].id;
    goal = addItem(goal, stageId, '一');
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[0].id, new Date(2026, 10, 28, 12));

    const pulse = getLearningPulse(goal, 2, new Date(2026, 10, 29, 8));
    expect(pulse.days).toHaveLength(14);
    expect(pulse.days.at(-1)?.count).toBe(0);
    expect(pulse.streak).toBe(1);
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

describe('learning goal kinds', () => {
  it('defaults new goals to custom and keeps the kind when editing', () => {
    const goal = makeGoal();
    expect(goal.kind).toBe('custom');
    expect(goal.reading).toBeUndefined();
    expect(goal.sprint).toBeUndefined();
    expect(updateLearningGoal(goal, { title: '改名' }, NOW).kind).toBe('custom');
  });

  it('normalizes legacy goals to custom and drops invalid kind state', () => {
    const legacy = normalizeLearningGoal({
      id: 'goal-legacy',
      title: '旧目标',
      stages: [],
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
    expect(legacy?.kind).toBe('custom');
    expect(legacy?.reading).toBeUndefined();
    expect(legacy?.sprint).toBeUndefined();

    const cleaned = normalizeLearningGoal({
      id: 'goal-cleaned',
      title: '坏数据',
      kind: 'unknown',
      stages: [],
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
      reading: { totalPages: -1, currentPage: 5, notes: [] },
      sprint: { targetScore: 1200, mockScores: [{ id: 'm', score: 2000, date: 'bad' }] },
    });
    expect(cleaned?.kind).toBe('custom');
    expect(cleaned?.reading).toBeUndefined();
    expect(cleaned?.sprint).toEqual({ targetScore: null, mockScores: [] });

    const withItem = normalizeLearningGoal({
      id: 'goal-item',
      title: '复习',
      kind: 'reading',
      stages: [
        {
          id: 'stage',
          title: '阶段',
          items: [
            {
              id: 'item',
              title: '任务',
              done: true,
              completedAt: NOW.toISOString(),
              createdAt: NOW.toISOString(),
              reviewedAt: 'not-a-date',
            },
          ],
        },
      ],
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
    expect(withItem?.stages[0].items[0].reviewedAt).toBeNull();
    expect(withItem?.kind).toBe('reading');
  });

  it('marks completed items reviewed and reopens them after the interval', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    const stageId = goal.stages[0].id;
    goal = addItem(goal, stageId, '任务');
    const itemId = goal.stages[0].items[0].id;
    expect(goal.stages[0].items[0].reviewedAt).toBeNull();

    goal = toggleLearningItem(goal, stageId, itemId, NOW);
    expect(goal.stages[0].items[0].reviewedAt).toBeNull();
    expect(isLearningItemDueForReview(goal.stages[0].items[0], NOW)).toBe(true);
    expect(isLearningItemDueForReview(goal.stages[0].items[0], NOW, 3)).toBe(true);

    goal = markLearningItemReviewed(goal, stageId, itemId, NOW);
    expect(goal.stages[0].items[0].reviewedAt).toBe(NOW.toISOString());
    expect(isLearningItemDueForReview(goal.stages[0].items[0], NOW)).toBe(false);
    expect(isLearningItemDueForReview(goal.stages[0].items[0], new Date('2026-12-05T08:00:00.000Z'))).toBe(false);
    expect(isLearningItemDueForReview(goal.stages[0].items[0], new Date('2026-12-08T08:00:00.000Z'))).toBe(true);

    goal = toggleLearningItem(goal, stageId, itemId, NOW);
    expect(goal.stages[0].items[0].reviewedAt).toBeNull();
    expect(markLearningItemReviewed(goal, stageId, itemId, NOW)).toBe(goal);
  });

  it('returns due completed items in completion order, up to the limit', () => {
    let goal = addLearningStage(makeGoal(), '阶段', NOW);
    const stageId = goal.stages[0].id;
    goal = addItem(goal, stageId, '一');
    goal = addItem(goal, stageId, '二');
    goal = addItem(goal, stageId, '三');
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[0].id, new Date('2026-11-27T08:00:00.000Z'));
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[1].id, new Date('2026-11-25T08:00:00.000Z'));
    goal = toggleLearningItem(goal, stageId, goal.stages[0].items[2].id, new Date('2026-11-26T08:00:00.000Z'));

    const queue = getReviewLearningItems(goal, 2, NOW);
    expect(queue.map((entry) => entry.item.title)).toEqual(['二', '三']);
    expect(queue[0].stageTitle).toBe('阶段');

    const reviewed = markLearningItemReviewed(goal, stageId, goal.stages[0].items[1].id, NOW);
    expect(getReviewLearningItems(reviewed, 5, NOW).map((entry) => entry.item.title)).toEqual(['三', '一']);
  });

  it('requires exam goals to keep at least two stages', () => {
    const exam = createLearningGoal({ title: '408 考研', kind: 'exam' }, NOW);
    if (!exam) {
      throw new Error('exam goal should be created');
    }
    let goal = addLearningStage(exam, '政治', NOW);
    goal = addLearningStage(goal, '英语', NOW);
    goal = addLearningStage(goal, '数学', NOW);
    expect(canDeleteLearningStage(goal)).toBe(true);

    const thirdId = goal.stages[2].id;
    goal = deleteLearningStage(goal, thirdId, NOW);
    expect(goal.stages).toHaveLength(2);
    expect(canDeleteLearningStage(goal)).toBe(false);
    const blocked = deleteLearningStage(goal, goal.stages[0].id, NOW);
    expect(blocked).toBe(goal);

    let custom = addLearningStage(makeGoal(), '唯一阶段', NOW);
    custom = deleteLearningStage(custom, custom.stages[0].id, NOW);
    expect(custom.stages).toHaveLength(0);
  });

  it('tracks reading pages and notes inside the book bounds', () => {
    const base = createLearningGoal({ title: '地下室手记', kind: 'reading' }, NOW);
    const reading = createReadingState(178);
    if (!base || !reading) {
      throw new Error('reading goal should be created');
    }
    let goal: LearningGoal = { ...base, reading };

    goal = updateReadingPage(goal, 500, NOW);
    expect(goal.reading?.currentPage).toBe(178);
    goal = updateReadingPage(goal, -3, NOW);
    expect(goal.reading?.currentPage).toBe(0);
    goal = updateReadingPage(goal, 40, NOW);
    expect(goal.reading?.currentPage).toBe(40);
    expect(getReadingProgress(goal)).toMatchObject({
      currentPage: 40,
      totalPages: 178,
      percent: 22,
      remainingPages: 138,
    });
    expect(getReadingProgress(makeGoal())).toBeNull();
    expect(updateReadingPage(goal, Number.NaN, NOW)).toBe(goal);
    expect(updateReadingPage(makeGoal(), 10, NOW).reading).toBeUndefined();

    goal = addReadingNote(goal, '  第一章很好  ', 999, NOW);
    expect(goal.reading?.notes.at(-1)).toMatchObject({ text: '第一章很好', page: 178 });
    const noteId = goal.reading!.notes.at(-1)!.id;
    goal = addReadingNote(goal, '   ', 3, NOW);
    goal = addReadingNote(goal, '无页码', null, NOW);
    expect(goal.reading?.notes.at(-1)?.page).toBeNull();
    goal = deleteReadingNote(goal, noteId, NOW);
    expect(goal.reading?.notes).toHaveLength(1);
  });

  it('caps reading notes at two hundred', () => {
    const base = createLearningGoal({ title: '书', kind: 'reading' }, NOW);
    const reading = createReadingState(10);
    if (!base || !reading) {
      throw new Error('reading goal should be created');
    }
    let goal: LearningGoal = { ...base, reading };
    for (let index = 0; index < 200; index += 1) {
      goal = addReadingNote(goal, `批注 ${index}`, null, NOW);
    }
    expect(goal.reading?.notes).toHaveLength(200);
    expect(addReadingNote(goal, '第 201 条', null, NOW)).toBe(goal);
    expect(deleteReadingNote(goal, 'missing', NOW)).toBe(goal);
  });

  it('records sprint mock scores and target scores', () => {
    const base = createLearningGoal({ title: '四级冲刺', kind: 'sprint' }, NOW);
    if (!base) {
      throw new Error('sprint goal should be created');
    }
    let goal: LearningGoal = { ...base, sprint: createSprintState(500) };
    goal = addSprintMockScore(goal, 470, '2026-11-20', NOW);
    expect(goal.sprint?.mockScores[0]).toMatchObject({ score: 470, date: '2026-11-20' });
    const mockId = goal.sprint!.mockScores[0].id;
    expect(addSprintMockScore(goal, 1200, '2026-11-21', NOW)).toBe(goal);
    expect(addSprintMockScore(goal, 88.5, '2026-11-21', NOW)).toBe(goal);
    expect(addSprintMockScore(goal, 100, '2026-13-01', NOW)).toBe(goal);
    const custom = makeGoal();
    expect(addSprintMockScore(custom, 100, '2026-11-21', NOW)).toBe(custom);

    expect(getSprintSummary(goal)).toMatchObject({
      targetScore: 500,
      latestScore: 470,
      mockCount: 1,
    });
    expect(getSprintSummary(makeGoal())).toBeNull();
    goal = setSprintTargetScore(goal, 550, NOW);
    expect(goal.sprint?.targetScore).toBe(550);
    goal = setSprintTargetScore(goal, null, NOW);
    expect(goal.sprint?.targetScore).toBeNull();
    goal = deleteSprintMockScore(goal, mockId, NOW);
    expect(goal.sprint?.mockScores).toHaveLength(0);
    expect(deleteSprintMockScore(goal, 'missing', NOW)).toBe(goal);
  });

  it('keeps kind-specific state when a plan is applied', () => {
    const reading = createReadingState(178);
    const sprint = createSprintState(500);
    const base = createLearningGoal({ title: '混合目标', kind: 'exam' }, NOW);
    if (!reading || !sprint || !base) {
      throw new Error('goal state should be created');
    }
    const goal: LearningGoal = { ...base, reading, sprint };
    const next = applyLearningPlan(
      goal,
      { summary: '', stages: [{ title: '新阶段', items: ['A'] }] },
      'replace',
      NOW,
    );
    expect(next.kind).toBe('exam');
    expect(next.reading).toEqual(reading);
    expect(next.sprint).toEqual(sprint);
  });
});