import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../lib/useModalFocus';
import {
  LEARNING_GOAL_DESCRIPTION_MAX_LENGTH,
  LEARNING_GOAL_TITLE_MAX_LENGTH,
  type LearningGoal,
} from '../../lib/types';
import type { LearningGoalInput } from './learning';
import styles from './GoalEditor.module.css';

interface GoalEditorProps {
  goal?: LearningGoal;
  onCancel: () => void;
  onSave: (input: LearningGoalInput) => void;
}

export default function GoalEditor({ goal, onCancel, onSave }: GoalEditorProps) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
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
    onSave({
      title,
      description,
      targetDate: targetDate || null,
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
            <p className={styles.subtitle}>一个长期目标，后面再拆成阶段和小任务。</p>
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