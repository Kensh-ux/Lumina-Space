import { describe, expect, it } from 'vitest';
import {
  addLearningStage,
  createLearningGoal,
} from '../src/features/learning/learning';
import { resolveDashboardView } from '../src/features/learning/GoalDashboard';
import { getVisibleLearningStages } from '../src/features/learning/LearningStages';
import { getRecentReadingNotes } from '../src/features/learning/ReadingDashboard';
import { sortSprintMocks } from '../src/features/learning/SprintDashboard';
import type { LearningGoal, ReadingNote, SprintMockScore } from '../src/lib/types';

const NOW = new Date('2026-11-29T08:00:00.000Z');

function makeGoal(): LearningGoal {
  const goal = createLearningGoal({ title: '学习目标' }, NOW);
  if (!goal) {
    throw new Error('goal should be created');
  }
  return goal;
}

describe('dashboard routing', () => {
  it('routes every known framework to its own dashboard', () => {
    expect(resolveDashboardView('exam')).toBe('exam');
    expect(resolveDashboardView('skill')).toBe('skill');
    expect(resolveDashboardView('reading')).toBe('reading');
    expect(resolveDashboardView('sprint')).toBe('sprint');
    expect(resolveDashboardView('course')).toBe('course');
  });

  it('routes custom and unknown kinds to the generic dashboard', () => {
    expect(resolveDashboardView('custom')).toBe('generic');
    expect(resolveDashboardView('legacy-kind')).toBe('generic');
  });
});

describe('learning stage filtering', () => {
  it('returns all stages when no stageId is given', () => {
    const goal = makeGoal();
    const withStages = addLearningStage(addLearningStage(goal, '政治'), '英语');
    expect(getVisibleLearningStages(withStages)).toHaveLength(2);
  });

  it('returns only the requested stage', () => {
    const goal = makeGoal();
    const withStages = addLearningStage(addLearningStage(goal, '政治'), '英语');
    const target = withStages.stages[1];
    const visible = getVisibleLearningStages(withStages, target.id);
    expect(visible.map((stage) => stage.title)).toEqual(['英语']);
  });

  it('returns no stages for a missing stageId', () => {
    const goal = makeGoal();
    expect(getVisibleLearningStages(addLearningStage(goal, '政治'), 'missing')).toEqual([]);
  });
});

describe('reading notes view', () => {
  it('sorts notes newest first and keeps the latest five by default', () => {
    const notes: ReadingNote[] = Array.from({ length: 6 }, (_, index) => ({
      id: `note-${index}`,
      text: `感悟 ${index}`,
      page: index + 1,
      createdAt: new Date(Date.UTC(2026, 10, 20 + index)).toISOString(),
    }));
    const recent = getRecentReadingNotes(notes);
    expect(recent.map((note) => note.id)).toEqual([
      'note-5',
      'note-4',
      'note-3',
      'note-2',
      'note-1',
    ]);
  });

  it('honours an explicit limit and does not mutate the source array', () => {
    const notes: ReadingNote[] = [
      {
        id: 'first',
        text: '第一条',
        createdAt: '2026-11-20T00:00:00.000Z',
      },
      {
        id: 'second',
        text: '第二条',
        createdAt: '2026-11-21T00:00:00.000Z',
      },
    ];
    expect(getRecentReadingNotes(notes, 1).map((note) => note.id)).toEqual(['second']);
    expect(getRecentReadingNotes(notes, 0)).toEqual([]);
    expect(notes.map((note) => note.id)).toEqual(['first', 'second']);
  });
});

describe('sprint mock ordering', () => {
  it('sorts mock scores oldest first and leaves the input untouched', () => {
    const mocks: SprintMockScore[] = [
      { id: 'late', score: 540, date: '2026-12-01' },
      { id: 'early', score: 480, date: '2026-11-15' },
      { id: 'middle', score: 510, date: '2026-11-24' },
    ];
    const sorted = sortSprintMocks(mocks);
    expect(sorted.map((mock) => mock.id)).toEqual(['early', 'middle', 'late']);
    expect(mocks.map((mock) => mock.id)).toEqual(['late', 'early', 'middle']);
  });
});