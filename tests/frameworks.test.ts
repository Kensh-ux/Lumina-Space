import { describe, expect, it } from 'vitest';
import {
  LEARNING_FRAMEWORK_EXAMPLES,
  LEARNING_KIND_LABELS,
  LEARNING_KIND_OPTIONS,
  createGoalFromFramework,
  getFrameworkExample,
  getLearningKindLabel,
  getLearningKindOption,
} from '../src/features/learning/frameworks';
import { LEARNING_GOAL_KINDS } from '../src/lib/types';

const NOW = new Date('2026-11-29T08:00:00.000Z');

describe('learning framework examples', () => {
  it('ships one complete example per non-custom kind', () => {
    const kinds = LEARNING_FRAMEWORK_EXAMPLES.map((example) => example.kind);
    expect(kinds).toEqual(['exam', 'skill', 'reading', 'sprint', 'course']);
    expect(new Set(kinds).size).toBe(5);
    for (const example of LEARNING_FRAMEWORK_EXAMPLES) {
      expect(example.title.trim()).not.toBe('');
      expect(example.description.trim()).not.toBe('');
      expect(example.guessLabel.trim()).not.toBe('');
      expect(example.stages.length).toBeGreaterThan(0);
      for (const stage of example.stages) {
        expect(stage.title.trim()).not.toBe('');
        expect(stage.items.length).toBeGreaterThan(0);
        for (const item of stage.items) {
          expect(item.trim()).not.toBe('');
        }
      }
      expect(example.guessLabel).not.toMatch(/TBD|待定|占位/i);
    }
  });

  it('describes the 408 example as four subjects ending on 2026-12-20', () => {
    const example = getFrameworkExample('exam');
    expect(example?.targetDate).toBe('2026-12-20');
    expect(example?.guessLabel).toBe('猜你想选：408 考研');
    expect(example?.stages.map((stage) => stage.title)).toEqual([
      '政治',
      '英语一',
      '数学一',
      '408',
    ]);
    expect(example?.stages.every((stage) => stage.items.length >= 2)).toBe(true);
  });

  it('includes a 178-page reading example and a 500-point sprint example', () => {
    const reading = getFrameworkExample('reading');
    expect(reading?.reading).toEqual({ totalPages: 178, currentPage: 0 });
    expect(reading?.reading?.totalPages).toBe(178);

    const sprint = getFrameworkExample('sprint');
    expect(sprint?.sprint?.targetScore).toBe(500);
    expect(sprint?.targetDate).toBe('2026-12-12');
  });

  it('keeps the CS50 example as a six-week course without a target date', () => {
    const example = getFrameworkExample('course');
    expect(example?.targetDate ?? null).toBeNull();
    expect(example?.stages).toHaveLength(6);
  });

  it('creates a real goal from a framework example', () => {
    const example = getFrameworkExample('exam');
    if (!example) {
      throw new Error('exam example should exist');
    }
    const goal = createGoalFromFramework(example, NOW);
    expect(goal).not.toBeNull();
    expect(goal?.kind).toBe('exam');
    expect(goal?.targetDate).toBe('2026-12-20');
    expect(goal?.title).toBe(example.title);
    expect(goal?.stages.map((stage) => stage.title)).toEqual(example.stages.map((stage) => stage.title));
    expect(goal?.stages.every((stage) => stage.items.length > 0)).toBe(true);
    expect(
      goal?.stages
        .flatMap((stage) => stage.items)
        .every((item) => !item.done && item.completedAt === null && item.reviewedAt === null),
    ).toBe(true);
  });

  it('copies reading and sprint state into the created goal', () => {
    const readingExample = getFrameworkExample('reading');
    const sprintExample = getFrameworkExample('sprint');
    if (!readingExample || !sprintExample) {
      throw new Error('examples should exist');
    }
    const readingGoal = createGoalFromFramework(readingExample, NOW);
    expect(readingGoal?.reading).toEqual({ totalPages: 178, currentPage: 0, notes: [] });
    expect(readingGoal?.sprint).toBeUndefined();

    const sprintGoal = createGoalFromFramework(sprintExample, NOW);
    expect(sprintGoal?.sprint).toEqual({ targetScore: 500, mockScores: [] });
    expect(sprintGoal?.reading).toBeUndefined();
  });

  it('rejects custom examples and blank titles', () => {
    expect(getFrameworkExample('custom')).toBeUndefined();
    const example = getFrameworkExample('skill');
    if (!example) {
      throw new Error('skill example should exist');
    }
    expect(createGoalFromFramework({ ...example, title: '   ' }, NOW)).toBeNull();
  });

  it('labels every goal kind', () => {
    for (const kind of LEARNING_GOAL_KINDS) {
      expect(LEARNING_KIND_LABELS[kind].trim()).not.toBe('');
      expect(getLearningKindLabel(kind)).toBe(LEARNING_KIND_LABELS[kind]);
    }
    expect(getLearningKindLabel('exam')).toBe('大目标 · 多科目');
    expect(getLearningKindLabel('skill')).toBe('小目标 · 语言技能');
  });

  it('offers one type-first option per kind with a clear label and tagline', () => {
    expect(LEARNING_KIND_OPTIONS.map((option) => option.kind)).toEqual(LEARNING_GOAL_KINDS);
    for (const option of LEARNING_KIND_OPTIONS) {
      expect(option.label).toBe(LEARNING_KIND_LABELS[option.kind]);
      expect(option.icon.trim()).not.toBe('');
      expect(option.tagline.trim()).not.toBe('');
      expect(option.description.trim()).not.toBe('');
      expect(getLearningKindOption(option.kind)).toBe(option);
    }
    expect(getLearningKindOption('custom').kind).toBe('custom');
    expect(getFrameworkExample('custom')).toBeUndefined();
    expect(getLearningKindOption('missing' as never).kind).toBe('custom');
  });
});