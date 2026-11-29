import { useRef, useState } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import { useAudio } from '../../lib/AudioProvider';
import type { LearningGoal } from '../../lib/types';
import { getLearningKindLabel } from './frameworks';
import { getDaysUntil, getLearningProgress } from './learning';
import styles from './LearningPanel.module.css';

interface LearningPanelProps {
  goals: readonly LearningGoal[];
  selectedGoalId: string | null;
  onSelectGoal: (id: string) => void;
  onCreateGoal: () => void;
  onDeleteGoal: (id: string) => void;
}

function deadlineLabel(goal: LearningGoal): string {
  const days = getDaysUntil(goal.targetDate);
  if (days === null) {
    return goal.targetDate ? '目标日期无效' : '未设目标日期';
  }
  if (days < 0) {
    return `已过期 ${Math.abs(days)} 天`;
  }
  if (days === 0) {
    return '目标日就是今天';
  }
  return `还有 ${days} 天`;
}

export default function LearningPanel({
  goals,
  selectedGoalId,
  onSelectGoal,
  onCreateGoal,
  onDeleteGoal,
}: LearningPanelProps) {
  const [deleteTarget, setDeleteTarget] = useState<LearningGoal | null>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const { playHover, playClick } = useAudio();

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <p className={styles.panelTitle}>任务</p>
          <p className={styles.panelHint}>把长期目标拆成下一步</p>
        </div>
        <button
          ref={createButtonRef}
          type="button"
          className={styles.createButton}
          onClick={onCreateGoal}
          onPointerEnter={playHover}
        >
          + 新建
        </button>
      </div>

      {goals.length === 0 ? (
        <div className={styles.empty}>
          <span aria-hidden="true">🌱</span>
          <p>还没有任务。</p>
          <p>选一个框架看看完整示例，或者从空白目标开始。</p>
          <button type="button" className={styles.emptyButton} onClick={onCreateGoal}>
            新建第一个任务
          </button>
        </div>
      ) : (
        <ul className={styles.goalList}>
          {goals.map((goal) => {
            const progress = getLearningProgress(goal);
            return (
              <li key={goal.id} className={styles.goalRow} data-active={goal.id === selectedGoalId}>
                <button
                  type="button"
                  className={styles.goalButton}
                  aria-current={goal.id === selectedGoalId ? 'true' : undefined}
                  onClick={() => {
                    playClick();
                    onSelectGoal(goal.id);
                  }}
                  onPointerEnter={playHover}
                >
                  <span className={styles.goalTitle}>{goal.title}</span>
                  <span className={styles.goalMeta}>
                    {getLearningKindLabel(goal.kind)} · {progress.done}/{progress.total} ·{' '}
                    {progress.percent}%
                  </span>
                  <span className={styles.bar} aria-hidden="true">
                    <span style={{ width: `${progress.percent}%` }} />
                  </span>
                  <span className={styles.goalDeadline}>{deadlineLabel(goal)}</span>
                </button>
                <button
                  type="button"
                  className={styles.deleteButton}
                  aria-label={`删除任务 ${goal.title}`}
                  title="删除任务"
                  onClick={() => setDeleteTarget(goal)}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className={styles.note}>任务、阶段和勾选进度只保存在本机。</p>

      {deleteTarget ? (
        <ConfirmDialog
          title="删除这个任务？"
          message={`「${deleteTarget.title}」的阶段和完成记录都会被删除，此操作不可撤销。`}
          confirmLabel="删除任务"
          danger
          onConfirm={() => {
            onDeleteGoal(deleteTarget.id);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
          fallbackFocusRef={createButtonRef}
        />
      ) : null}
    </div>
  );
}