import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../lib/useModalFocus';
import type { LearningGoal } from '../../lib/types';
import {
  LEARNING_FRAMEWORK_EXAMPLES,
  createGoalFromFramework,
  getLearningKindLabel,
  type LearningFrameworkExample,
} from './frameworks';
import styles from './FrameworkPicker.module.css';

interface FrameworkPickerProps {
  onClose: () => void;
  onCreate: (goal: LearningGoal) => void;
  onCustom: () => void;
}

function countItems(example: LearningFrameworkExample): number {
  return example.stages.reduce((total, stage) => total + stage.items.length, 0);
}

export default function FrameworkPicker({ onClose, onCreate, onCustom }: FrameworkPickerProps) {
  const [selected, setSelected] = useState<LearningFrameworkExample | null>(null);
  const [error, setError] = useState('');
  const firstCardRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const headingId = useId();
  const { dialogRef, handleKeyDown } = useModalFocus();

  useEffect(() => {
    if (selected) {
      backButtonRef.current?.focus();
    } else {
      firstCardRef.current?.focus();
    }
  }, [selected]);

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
      onClose();
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [onClose]);

  const handleUseFramework = () => {
    if (!selected) {
      return;
    }
    const goal = createGoalFromFramework(selected);
    if (!goal) {
      setError('这个示例暂时不可用，换一个试试。');
      return;
    }
    onCreate(goal);
  };

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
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
              {selected ? selected.title : '新建学习任务'}
            </h2>
            <p className={styles.subtitle}>
              {selected ? '先看看完整示例，再决定要不要用。' : '选一个框架，示例里的阶段和条目都能改。'}
            </p>
          </div>
          <button type="button" className={styles.closeButton} aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>

        {selected ? (
          <div className={styles.preview}>
            <button
              ref={backButtonRef}
              type="button"
              className={styles.backButton}
              onClick={() => {
                setError('');
                setSelected(null);
              }}
            >
              ← 返回框架列表
            </button>

            <p className={styles.description}>{selected.description}</p>
            <div className={styles.previewMeta}>
              <span className={styles.pill}>{getLearningKindLabel(selected.kind)}</span>
              <span className={styles.pill}>
                {selected.targetDate ? `目标日期 ${selected.targetDate}` : '暂不设目标日期'}
              </span>
              {selected.reading ? (
                <span className={styles.pill}>共 {selected.reading.totalPages} 页</span>
              ) : null}
              {selected.sprint ? (
                <span className={styles.pill}>
                  目标分 {selected.sprint.targetScore ?? '未设置'}
                </span>
              ) : null}
            </div>

            <div className={styles.stageList}>
              {selected.stages.map((stage) => (
                <section key={stage.title} className={styles.stage}>
                  <h3 className={styles.stageTitle}>
                    {stage.title}
                    <span className={styles.stageCount}>{stage.items.length}</span>
                  </h3>
                  <ul className={styles.stageItems}>
                    {stage.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <p className={styles.note}>创建后阶段、条目、日期都可以修改。</p>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => {
                  setError('');
                  setSelected(null);
                }}
              >
                只看看
              </button>
              <button type="button" className={styles.useButton} onClick={handleUseFramework}>
                使用这个框架
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className={styles.grid}>
              {LEARNING_FRAMEWORK_EXAMPLES.map((example, index) => (
                <button
                  key={example.kind}
                  ref={index === 0 ? firstCardRef : undefined}
                  type="button"
                  className={styles.card}
                  onClick={() => setSelected(example)}
                >
                  <span className={styles.cardTop}>
                    <span className={styles.icon} aria-hidden="true">
                      {example.icon}
                    </span>
                    <span className={styles.badge}>{getLearningKindLabel(example.kind)}</span>
                  </span>
                  <span className={styles.cardTitle}>{example.title}</span>
                  <span className={styles.guess}>{example.guessLabel}</span>
                  <span className={styles.meta}>
                    {example.stages.length} 个阶段 · {countItems(example)} 个条目
                  </span>
                </button>
              ))}
              <button type="button" className={`${styles.card} ${styles.customCard}`} onClick={onCustom}>
                <span className={styles.cardTop}>
                  <span className={styles.icon} aria-hidden="true">
                    ✏️
                  </span>
                  <span className={styles.badge}>自定义</span>
                </span>
                <span className={styles.cardTitle}>自定义空白目标</span>
                <span className={styles.guess}>从空白开始，自己拆阶段</span>
                <span className={styles.meta}>不套用示例</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}