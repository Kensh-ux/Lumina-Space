import type { ReactNode } from 'react';
import type { LearningGoal } from '../../lib/types';
import { getLearningKindLabel } from './frameworks';
import { getDaysUntil } from './learning';
import styles from './Dashboard.module.css';

interface DashboardHeaderProps {
  goal: LearningGoal;
  eyebrow: string;
  onEdit: () => void;
  onDelete: () => void;
  children?: ReactNode;
}

function targetSummary(goal: LearningGoal): string {
  if (!goal.targetDate) {
    return '未设目标日期';
  }
  const label = goal.targetDate.replaceAll('-', '.');
  const days = getDaysUntil(goal.targetDate);
  if (days === null) {
    return `目标 ${label}`;
  }
  if (days === 0) {
    return `目标日 ${label} · 就是今天`;
  }
  if (days > 0) {
    return `距 ${label} 还有 ${days} 天`;
  }
  return `已过期 ${Math.abs(days)} 天 · ${label}`;
}

export default function DashboardHeader({
  goal,
  eyebrow,
  onEdit,
  onDelete,
  children,
}: DashboardHeaderProps) {
  const kindLabel = getLearningKindLabel(goal.kind);

  return (
    <header className={styles.dashHeader}>
      <div className={styles.dashTitleGroup}>
        <p className={styles.dashEyebrow}>{eyebrow}</p>
        <h2 className={styles.dashTitle}>{goal.title}</h2>
        {goal.description ? <p className={styles.dashDescription}>{goal.description}</p> : null}
        <div className={styles.dashMeta}>
          {kindLabel !== eyebrow ? <span className={styles.kindTag}>{kindLabel}</span> : null}
          <span className={styles.dateTag}>{targetSummary(goal)}</span>
        </div>
        {children ? <div className={styles.dashExtra}>{children}</div> : null}
      </div>
      <div className={styles.dashActions}>
        <button type="button" className={styles.dashGhost} onClick={onEdit}>
          编辑
        </button>
        <button type="button" className={styles.dashDanger} onClick={onDelete}>
          删除
        </button>
      </div>
    </header>
  );
}