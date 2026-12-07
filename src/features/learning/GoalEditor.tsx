import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../lib/useModalFocus';
import {
  LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  LEARNING_GOAL_TITLE_MAX_LENGTH,
  LEARNING_READING_PAGE_MAX,
  LEARNING_SPRINT_SCORE_MAX,
  type LearningGoal,
  type LearningGoalKind,
} from '../../lib/types';
import { getLearningKindLabel } from './frameworks';
import type { LearningGoalInput } from './learning';
import styles from './GoalEditor.module.css';

interface GoalEditorProps {
  goal?: LearningGoal;
  initialKind?: LearningGoalKind;
  onCancel: () => void;
  onSave: (input: LearningGoalInput) => void;
}

export default function GoalEditor({ goal, initialKind, onCancel, onSave }: GoalEditorProps) {
  const kind = goal?.kind ?? initialKind ?? 'custom';
  const [title, setTitle] = useState(goal?.title ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [readingPages, setReadingPages] = useState(
    goal?.reading ? String(goal.reading.totalPages) : '',
  );
  const [sprintTarget, setSprintTarget] = useState(
    goal?.sprint?.targetScore != null ? String(goal.sprint.targetScore) : '',
  );
  const [error, setError] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const headingId = useId();
  const { dialogRef, handleKeyDown } = useModalFocus();

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const trigger = triggerRef.current;
    return () => {
      if (trigger?.isConnected) {
        trigger.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [onCancel]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length === 0) {
      setError('给这个任务起一个名字。');
      return;
    }
    let totalPages: number | null = null;
    if (kind === 'reading') {
      totalPages = Number(readingPages);
      if (
        readingPages.trim() === '' ||
        !Number.isInteger(totalPages) ||
        totalPages < 1 ||
        totalPages > LEARNING_READING_PAGE_MAX
      ) {
        setError(`全书页数需要是 1 到 ${LEARNING_READING_PAGE_MAX} 的整数。`);
        return;
      }
    }
    let targetScore: number | null = null;
    if (kind === 'sprint' && sprintTarget.trim() !== '') {
      targetScore = Number(sprintTarget);
      if (
        !Number.isInteger(targetScore) ||
        targetScore < 0 ||
        targetScore > LEARNING_SPRINT_SCORE_MAX
      ) {
        setError(`目标分需要是 0 到 ${LEARNING_SPRINT_SCORE_MAX} 的整数，或留空。`);
        return;
      }
    }
    onSave({
      title,
      description,
      targetDate: targetDate || null,
      kind,
      ...(kind === 'reading' ? { readingTotalPages: totalPages } : {}),
      ...(kind === 'sprint' ? { sprintTargetScore: targetScore } : {}),
    });
  };

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.header}>
          <div>
            <h2 id={headingId} className={styles.title}>
              {goal ? '编辑任务' : '新建任务'}
            </h2>
            <p className={styles.subtitle}>
              <span className={styles.kindTag}>{getLearningKindLabel(kind)}</span>
              {goal ? '任务类型创建后保持不变。' : '先按这个类型建框架，阶段和条目以后再慢慢补。'}
            </p>
          </div>
          <button type="button" className={styles.closeButton} aria-label="关闭" onClick={onCancel}>
            ×
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            <span className={styles.label}>任务名称</span>
            <input
              ref={titleRef}
              className={styles.input}
              value={title}
              maxLength={LEARNING_GOAL_TITLE_MAX_LENGTH}
              placeholder="例如：考研数学、C 语言、教资科目二"
              onChange={(event) => {
                setTitle(event.target.value);
                setError('');
              }}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>补充说明（可选）</span>
            <textarea
              className={styles.textarea}
              value={description}
              maxLength={LEARNING_GOAL_DESCRIPTION_MAX_LENGTH}
              rows={3}
              placeholder="现在的水平、想达到的程度、用的资料……"
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>目标日期（可选）</span>
            <div className={styles.dateRow}>
              <input
                type="date"
                className={styles.input}
                value={targetDate}
                onChange={(event) => setTargetDate(event.target.value)}
              />
              {targetDate ? (
                <button
                  type="button"
                  className={styles.clearButton}
                  onClick={() => setTargetDate('')}
                >
                  清除日期
                </button>
              ) : null}
            </div>
          </label>

          {kind === 'reading' ? (
            <label className={styles.field}>
              <span className={styles.label}>全书页数</span>
              <input
                type="number"
                className={styles.input}
                min={1}
                max={LEARNING_READING_PAGE_MAX}
                step={1}
                value={readingPages}
                placeholder="例如 320"
                onChange={(event) => {
                  setReadingPages(event.target.value);
                  setError('');
                }}
              />
              <span className={styles.fieldHint}>
                阅读进度和随感页码都按这个总页数计算。
              </span>
            </label>
          ) : null}

          {kind === 'sprint' ? (
            <label className={styles.field}>
              <span className={styles.label}>目标分（可选）</span>
              <input
                type="number"
                className={styles.input}
                min={0}
                max={LEARNING_SPRINT_SCORE_MAX}
                step={1}
                value={sprintTarget}
                placeholder="例如 500"
                onChange={(event) => {
                  setSprintTarget(event.target.value);
                  setError('');
                }}
              />
              <span className={styles.fieldHint}>
                目标分只用来对照模考趋势，不影响任务进度。
              </span>
            </label>
          ) : null}

          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onCancel}>
              取消
            </button>
            <button type="submit" className={styles.saveButton}>
              {goal ? '保存修改' : '创建任务'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}