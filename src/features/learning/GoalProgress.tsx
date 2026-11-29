import type { LearningGoal } from '../../lib/types';
import {
  getDaysUntil,
  getLearningProgress,
  getNextLearningItems,
  getRecentCompletionCounts,
  getStageProgress,
} from './learning';
import styles from './Learning.module.css';

interface GoalProgressProps {
  goal: LearningGoal;
  onToggleItem: (stageId: string, itemId: string) => void;
}

function targetLabel(goal: LearningGoal): string {
  if (!goal.targetDate) {
    return '还没有设目标日期';
  }
  const days = getDaysUntil(goal.targetDate);
  if (days === null) {
    return '目标日期无效';
  }
  if (days < 0) {
    return `目标日已过 ${Math.abs(days)} 天`;
  }
  if (days === 0) {
    return '目标日就是今天';
  }
  return `距离目标日还有 ${days} 天`;
}

export default function GoalProgress({ goal, onToggleItem }: GoalProgressProps) {
  const progress = getLearningProgress(goal);
  const stageProgress = getStageProgress(goal);
  const nextItems = getNextLearningItems(goal, 3);
  const week = getRecentCompletionCounts(goal, 7);
  const maxCount = Math.max(1, ...week.map((day) => day.count));
  const remaining = Math.max(0, progress.total - progress.done);

  return (
    <>
      <section className={styles.overviewCard} aria-label="目标概览">
        <div className={styles.ringWrap}>
          <svg className={styles.ring} viewBox="0 0 120 120" role="img" aria-label={`总进度 ${progress.percent}%`}>
            <circle className={styles.ringTrack} cx="60" cy="60" r="52" pathLength="100" />
            <circle
              className={styles.ringValue}
              cx="60"
              cy="60"
              r="52"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - progress.percent}
            />
          </svg>
          <div className={styles.ringText}>
            <strong>{progress.percent}%</strong>
            <span>总进度</span>
          </div>
        </div>

        <div className={styles.overviewMain}>
          <div className={styles.targetLine}>
            <span className={styles.targetDate}>
              {goal.targetDate ? goal.targetDate.replaceAll('-', '.') : '未设目标日期'}
            </span>
            <span className={styles.targetHint}>{targetLabel(goal)}</span>
          </div>
          <div className={styles.statGrid}>
            <div className={styles.stat}>
              <strong>{progress.done}</strong>
              <span>已学</span>
            </div>
            <div className={styles.stat}>
              <strong>{remaining}</strong>
              <span>待学</span>
            </div>
            <div className={styles.stat}>
              <strong>{progress.total}</strong>
              <span>小任务</span>
            </div>
            <div className={styles.stat}>
              <strong>{stageProgress.length}</strong>
              <span>阶段</span>
            </div>
          </div>
        </div>
      </section>

      <div className={styles.insightGrid}>
        <section className={styles.insightCard} aria-label="下一步">
          <div className={styles.cardHeading}>
            <h3 className={styles.cardTitle}>下一步</h3>
            <span className={styles.cardHint}>从最靠前的未完成项开始</span>
          </div>
          {nextItems.length === 0 ? (
            <p className={styles.mutedText}>
              {progress.total === 0 ? '还没有小任务，先添加阶段和任务。' : '全部完成了，给自己一点奖励。'}
            </p>
          ) : (
            <ul className={styles.nextList}>
              {nextItems.map((next) => (
                <li key={next.item.id} className={styles.nextItem}>
                  <input
                    id={`next-${next.item.id}`}
                    type="checkbox"
                    className={styles.checkbox}
                    checked={next.item.done}
                    onChange={() => onToggleItem(next.stageId, next.item.id)}
                  />
                  <label htmlFor={`next-${next.item.id}`} className={styles.nextLabel}>
                    <span>{next.item.title}</span>
                    <small>{next.stageTitle}</small>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.insightCard} aria-label="最近七天完成情况">
          <div className={styles.cardHeading}>
            <h3 className={styles.cardTitle}>最近 7 天</h3>
            <span className={styles.cardHint}>按完成时间统计</span>
          </div>
          <div className={styles.weekChart}>
            {week.map((day) => (
              <div key={day.date} className={styles.weekColumn}>
                <span className={styles.weekCount}>{day.count > 0 ? day.count : ''}</span>
                <span className={styles.weekTrack}>
                  <span
                    className={styles.weekBar}
                    style={{ height: `${Math.max(6, (day.count / maxCount) * 100)}%` }}
                  />
                </span>
                <span className={styles.weekLabel}>{day.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}