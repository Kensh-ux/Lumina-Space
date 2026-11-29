import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import { useAudio } from '../../lib/AudioProvider';
import { LEARNING_GOAL_LIMIT, type LearningGoal } from '../../lib/types';
import { createLearningGoal, getDaysUntil, getLearningProgress } from './learning';
import styles from './LearningPanel.module.css';

interface LearningPanelProps {
  goals: readonly LearningGoal[];
  selectedGoalId: string | null;
  onSelectGoal: (id: string) => void;
  onSaveGoal: (goal: LearningGoal) => void;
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
  onSaveGoal,
  onDeleteGoal,
}: LearningPanelProps) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LearningGoal | null>(null);
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const createInputRef = useRef<HTMLInputElement>(null);
  const { playHover, playClick } = useAudio();

  const openCreate = () => {
    setError('');
    setTitle('');
    setCreating(true);
    requestAnimationFrame(() => createInputRef.current?.focus());
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (goals.length >= LEARNING_GOAL_LIMIT) {
      setError(`最多保存 ${LEARNING_GOAL_LIMIT} 个任务。`);
      return;
    }
    const goal = createLearningGoal({ title });
    if (!goal) {
      setError('给这个任务起一个名字。');
      return;
    }
    playClick();
    onSaveGoal(goal);
    onSelectGoal(goal.id);
    setCreating(false);
    setTitle('');
    setError('');
  };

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
          onClick={() => (creating ? setCreating(false) : openCreate())}
          onPointerEnter={playHover}
        >
          {creating ? '取消' : '+ 新建'}
        </button>
      </div>

      {creating ? (
        <form className={styles.createForm} onSubmit={handleCreate}>
          <input
            ref={createInputRef}
            className={styles.input}
            value={title}
            maxLength={80}
            placeholder="例如：考研数学、C 语言"
            aria-label="新任务名称"
            onChange={(event) => {
              setTitle(event.target.value);
              setError('');
            }}
          />
          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} onClick={playClick}>
              创建
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setCreating(false);
                setError('');
              }}
            >
              取消
            </button>
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}

      {goals.length === 0 && !creating ? (
        <div className={styles.empty}>
          <span aria-hidden="true">🌱</span>
          <p>还没有任务。</p>
          <p>新建一个长期目标，或者让右侧助手帮你搭框架。</p>
          <button type="button" className={styles.emptyButton} onClick={openCreate}>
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
                    {progress.done}/{progress.total} · {progress.percent}%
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