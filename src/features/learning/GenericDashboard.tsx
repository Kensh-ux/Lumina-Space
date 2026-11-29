import type { LearningGoal } from '../../lib/types';
import { getLearningProgress, toggleLearningItem } from './learning';
import GoalProgress from './GoalProgress';
import LearningStages from './LearningStages';
import styles from './Learning.module.css';

interface GenericDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function GenericDashboard({
  goal,
  onSaveGoal,
  onEdit,
  onDelete,
}: GenericDashboardProps) {
  const progress = getLearningProgress(goal);

  return (
    <article className={styles.dashboard} aria-label={`任务 ${goal.title}`}>
      <header className={styles.dashboardHeader}>
        <div className={styles.dashboardTitleGroup}>
          <p className={styles.eyebrow}>当前任务</p>
          <h2 className={styles.dashboardTitle}>{goal.title}</h2>
          {goal.description ? <p className={styles.description}>{goal.description}</p> : null}
          <div className={styles.headerMeta}>
            <span className={styles.metaChip}>进度 {progress.percent}%</span>
            <span className={styles.metaChip}>
              {progress.done}/{progress.total} 已完成
            </span>
            {goal.targetDate ? (
              <span className={styles.metaChip}>目标 {goal.targetDate.replaceAll('-', '.')}</span>
            ) : null}
          </div>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.ghostAction} onClick={onEdit}>
            编辑
          </button>
          <button type="button" className={styles.dangerAction} onClick={onDelete}>
            删除
          </button>
        </div>
      </header>

      <GoalProgress
        goal={goal}
        onToggleItem={(stageId, itemId) => onSaveGoal(toggleLearningItem(goal, stageId, itemId))}
      />

      <LearningStages goal={goal} onSaveGoal={onSaveGoal} />
    </article>
  );
}