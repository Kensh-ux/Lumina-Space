import { useState } from 'react';
import type { FormEvent } from 'react';
import { toLocalDateString } from '../../lib/date';
import ConfirmDialog from '../../lib/ConfirmDialog';
import {
  LEARNING_SPRINT_SCORE_MAX,
  type LearningGoal,
  type SprintMockScore,
} from '../../lib/types';
import {
  addSprintMockScore,
  deleteSprintMockScore,
  getDaysUntil,
  getNextLearningItems,
  getSprintSummary,
  toggleLearningItem,
} from './learning';
import DashboardHeader from './DashboardHeader';
import LearningPulse from './LearningPulse';
import LearningStages from './LearningStages';
import styles from './Dashboard.module.css';

interface SprintDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function sortSprintMocks(
  mocks: readonly SprintMockScore[],
): SprintMockScore[] {
  return [...mocks].sort((left, right) => left.date.localeCompare(right.date));
}

function countdownText(days: number | null): string {
  if (days === null) {
    return '还没有目标日期';
  }
  if (days === 0) {
    return '今天考试';
  }
  if (days > 0) {
    return `还剩 ${days} 天`;
  }
  return `已过期 ${Math.abs(days)} 天`;
}

function MockTrend({
  mocks,
  targetScore,
}: {
  mocks: readonly SprintMockScore[];
  targetScore: number | null;
}) {
  if (mocks.length === 0) {
    return <p className={styles.softEmpty}>还没有模考记录。先记录一次，看看趋势。</p>;
  }
  const width = 340;
  const height = 120;
  const padding = 16;
  const scores = mocks.map((mock) => mock.score);
  const lowest = Math.min(...scores);
  const highest = Math.max(...scores);
  const spread = Math.max(20, highest - lowest);
  const lower = Math.max(
    0,
    Math.min(lowest, targetScore ?? lowest) - spread * 0.25,
  );
  const upper = Math.min(
    LEARNING_SPRINT_SCORE_MAX,
    Math.max(highest, targetScore ?? highest) + spread * 0.25,
  );
  const domain = Math.max(1, upper - lower);
  const points = mocks.map((mock, index) => {
    const x =
      mocks.length === 1
        ? width / 2
        : padding + (index / (mocks.length - 1)) * (width - padding * 2);
    const y =
      height - padding - ((mock.score - lower) / domain) * (height - padding * 2);
    return { mock, x, y };
  });
  const targetY =
    targetScore === null
      ? null
      : height - padding - ((targetScore - lower) / domain) * (height - padding * 2);
  const areaPoints =
    points.length > 1
      ? `${points.map((point) => `${point.x},${point.y}`).join(' ')} ${
          points[points.length - 1].x
        },${height - padding} ${points[0].x},${height - padding}`
      : null;

  return (
    <svg
      className={styles.sprintChart}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={
        targetScore === null
          ? '模考分数趋势'
          : `模考分数趋势，目标 ${targetScore} 分`
      }
    >
      <line
        className={styles.chartBaseline}
        x1={padding}
        y1={height - padding}
        x2={width - padding}
        y2={height - padding}
      />
      {areaPoints ? <polygon className={styles.chartArea} points={areaPoints} /> : null}
      {targetY !== null ? (
        <line
          className={styles.chartTarget}
          x1={padding}
          y1={targetY}
          x2={width - padding}
          y2={targetY}
        />
      ) : null}
      {points.length > 1 ? (
        <polyline
          className={styles.chartLine}
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
        />
      ) : null}
      {points.map((point, index) => (
        <circle
          key={point.mock.id}
          className={`${styles.chartDot} ${
            index === points.length - 1 ? styles.chartDotLatest : ''
          }`}
          cx={point.x}
          cy={point.y}
          r={index === points.length - 1 ? 5 : 4}
        >
          <title>{`${point.mock.date} · ${point.mock.score} 分`}</title>
        </circle>
      ))}
    </svg>
  );
}

function MockScoreSection({
  goal,
  mocks,
  onSaveGoal,
}: {
  goal: LearningGoal;
  mocks: readonly SprintMockScore[];
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const [scoreDraft, setScoreDraft] = useState('');
  const [dateDraft, setDateDraft] = useState(toLocalDateString());
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SprintMockScore | null>(null);
  const summary = getSprintSummary(goal);
  const targetScore = summary?.targetScore ?? null;
  const targetHint =
    targetScore === null
      ? '还没有设置目标分'
      : summary?.gap === null || summary?.gap === undefined
        ? `目标 ${targetScore} 分`
        : summary.gap > 0
          ? `目标 ${targetScore} 分 · 还差 ${summary.gap}`
          : `目标 ${targetScore} 分 · 超 ${Math.abs(summary.gap)}`;

  const submitMock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const score = Number(scoreDraft);
    if (
      scoreDraft.trim() === '' ||
      !Number.isInteger(score) ||
      score < 0 ||
      score > LEARNING_SPRINT_SCORE_MAX
    ) {
      setFormError(`分数需要是 0 到 ${LEARNING_SPRINT_SCORE_MAX} 的整数。`);
      return;
    }
    const next = addSprintMockScore(goal, score, dateDraft);
    if (next === goal) {
      setFormError('日期格式应为 YYYY-MM-DD。');
      return;
    }
    onSaveGoal(next);
    setScoreDraft('');
    setFormError('');
  };

  return (
    <section className={styles.sprintChartCard} aria-label="模考趋势">
      <div className={styles.sectionHead}>
        <h3 className={styles.sectionTitle}>模考趋势</h3>
        <span className={styles.sectionHint}>{targetHint}</span>
      </div>
      <MockTrend mocks={mocks} targetScore={targetScore} />
      {mocks.length > 0 ? (
        <ul className={styles.mockList}>
          {mocks.map((mock) => (
            <li key={mock.id} className={styles.mockRow}>
              <span>{mock.date.replaceAll('-', '.')}</span>
              <strong>{mock.score}</strong>
              <button
                type="button"
                className={styles.noteDelete}
                onClick={() => setDeleteTarget(mock)}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <form className={styles.mockForm} onSubmit={submitMock}>
        <label>
          分数
          <input
            type="number"
            min={0}
            max={LEARNING_SPRINT_SCORE_MAX}
            step={1}
            value={scoreDraft}
            placeholder="例如 520"
            onChange={(event) => setScoreDraft(event.target.value)}
          />
        </label>
        <label>
          日期
          <input
            type="date"
            value={dateDraft}
            onChange={(event) => setDateDraft(event.target.value)}
          />
        </label>
        <button type="submit" className={styles.primaryBtn}>
          记录模考
        </button>
        {formError ? (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        ) : null}
      </form>
      {deleteTarget ? (
        <ConfirmDialog
          title="删除这次模考？"
          message={`${deleteTarget.date} 的 ${deleteTarget.score} 分会从趋势里移除。`}
          confirmLabel="删除"
          danger
          onConfirm={() => {
            onSaveGoal(deleteSprintMockScore(goal, deleteTarget.id));
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
      <p className={styles.sprintNote}>模考分数只做趋势参考，不改变阶段进度。</p>
    </section>
  );
}

export default function SprintDashboard({
  goal,
  onSaveGoal,
  onEdit,
  onDelete,
}: SprintDashboardProps) {
  const sprint = goal.sprint;
  const summary = getSprintSummary(goal);
  const days = getDaysUntil(goal.targetDate);
  const mocks = sortSprintMocks(sprint?.mockScores ?? []);
  const training = getNextLearningItems(goal, 3);

  return (
    <article
      className={`${styles.dashboardShell} ${styles.sprintDashboard}`}
      aria-label={`任务 ${goal.title}`}
    >
      <DashboardHeader goal={goal} eyebrow="考试冲刺" onEdit={onEdit} onDelete={onDelete} />

      <section
        className={styles.sprintHero}
        data-urgent={days !== null && days >= 0 && days <= 7 ? 'true' : 'false'}
        aria-label="冲刺倒计时"
      >
        <p className={styles.sprintCountdownLabel}>距离目标</p>
        <p className={styles.sprintCountdown}>{countdownText(days)}</p>
        <div className={styles.sprintStats}>
          <div>
            <strong>{summary?.targetScore ?? '—'}</strong>
            <span>目标分</span>
          </div>
          <div>
            <strong>{summary?.latestScore ?? '—'}</strong>
            <span>最近模考</span>
          </div>
          <div>
            <strong>{summary?.mockCount ?? 0}</strong>
            <span>次模考</span>
          </div>
        </div>
      </section>

      <LearningPulse goal={goal} />

      <div className={styles.sprintLayout}>
        {sprint ? (
          <MockScoreSection goal={goal} mocks={mocks} onSaveGoal={onSaveGoal} />
        ) : (
          <p className={styles.softEmpty}>
            这个目标没有冲刺数据，请用“考试冲刺”框架重新创建。
          </p>
        )}

        <section className={styles.trainingCard} aria-label="今日训练">
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>今日训练</h3>
            <span className={styles.sectionHint}>{training.length} 项</span>
          </div>
          {training.length === 0 ? (
            <p className={styles.softEmpty}>今天没有待完成的小任务。</p>
          ) : (
            <ul className={styles.nextList}>
              {training.map(({ stageId, stageTitle, item }) => (
                <li key={item.id} className={styles.nextRow}>
                  <input
                    id={`sprint-next-${item.id}`}
                    type="checkbox"
                    className={styles.checkbox}
                    checked={item.done}
                    onChange={() => onSaveGoal(toggleLearningItem(goal, stageId, item.id))}
                  />
                  <label htmlFor={`sprint-next-${item.id}`}>
                    <span>{item.title}</span>
                    <small>{stageTitle}</small>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <details className={styles.manageDetails}>
        <summary>管理阶段与条目</summary>
        <LearningStages goal={goal} onSaveGoal={onSaveGoal} />
      </details>
    </article>
  );
}