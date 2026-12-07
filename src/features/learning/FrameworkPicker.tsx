import { useEffect, useId, useRef, useState } from 'react';
import type { Ref } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../../lib/useModalFocus';
import type { LearningGoal, LearningGoalKind } from '../../lib/types';
import {
  LEARNING_KIND_OPTIONS,
  createGoalFromFramework,
  getFrameworkExample,
  getLearningKindOption,
  type LearningFrameworkExample,
  type LearningKindOption,
} from './frameworks';
import styles from './FrameworkPicker.module.css';

interface FrameworkPickerProps {
  onClose: () => void;
  onCreate: (goal: LearningGoal) => void;
  onBlank: (kind: LearningGoalKind) => void;
}

function countItems(example: LearningFrameworkExample): number {
  return example.stages.reduce((total, stage) => total + stage.items.length, 0);
}

function KindCard({
  option,
  buttonRef,
  onOpen,
}: {
  option: LearningKindOption;
  buttonRef?: Ref<HTMLButtonElement>;
  onOpen: (option: LearningKindOption) => void;
}) {
  const example = getFrameworkExample(option.kind);
  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${styles.card} ${example ? '' : styles.blankCard}`}
      onClick={() => onOpen(option)}
    >
      <span className={styles.cardHead}>
        <span className={styles.icon} aria-hidden="true">
          {option.icon}
        </span>
        <span className={styles.cardKind}>{option.label}</span>
      </span>
      <span className={styles.tagline}>{option.tagline}</span>
      {example ? (
        <span className={styles.example}>
          <span className={styles.guessTag}>猜你想选</span>
          <span className={styles.exampleTitle}>{example.title}</span>
          <span className={styles.exampleMeta}>
            {example.stages.length} 个阶段 · {countItems(example)} 个条目
          </span>
        </span>
      ) : (
        <span className={styles.blankHint}>不套示例，直接得到一个空白框架</span>
      )}
      <span className={styles.cardHint}>
        {example ? '看示例，或从空白开始' : '点击新建'}
      </span>
    </button>
  );
}

export default function FrameworkPicker({ onClose, onCreate, onBlank }: FrameworkPickerProps) {
  const [selectedKind, setSelectedKind] = useState<LearningGoalKind | null>(null);
  const [error, setError] = useState('');
  const firstCardRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );
  const headingId = useId();
  const { dialogRef, handleKeyDown } = useModalFocus();

  const selectedOption = selectedKind ? getLearningKindOption(selectedKind) : null;
  const selectedExample = selectedKind ? getFrameworkExample(selectedKind) : undefined;

  useEffect(() => {
    if (selectedKind) {
      backButtonRef.current?.focus();
    } else {
      firstCardRef.current?.focus();
    }
  }, [selectedKind]);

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

  const openKind = (option: LearningKindOption) => {
    setError('');
    if (!getFrameworkExample(option.kind)) {
      onBlank(option.kind);
      return;
    }
    setSelectedKind(option.kind);
  };

  const handleUseExample = () => {
    if (!selectedExample) {
      return;
    }
    const goal = createGoalFromFramework(selectedExample);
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
              {selectedOption ? selectedOption.label : '新建学习任务'}
            </h2>
            <p className={styles.subtitle}>
              {selectedOption
                ? '示例只是起点，创建后阶段、条目和日期都可以改。'
                : '先选任务类型。示例只是参考，不选示例就从空白框架开始。'}
            </p>
          </div>
          <button type="button" className={styles.closeButton} aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>

        {selectedOption ? (
          <div className={styles.preview}>
            <button
              ref={backButtonRef}
              type="button"
              className={styles.backButton}
              onClick={() => {
                setError('');
                setSelectedKind(null);
              }}
            >
              ← 返回类型列表
            </button>

            {selectedExample ? (
              <div className={styles.exampleBanner}>
                <div className={styles.exampleBannerCopy}>
                  <span className={styles.guessTag}>猜你想选</span>
                  <strong className={styles.exampleBannerTitle}>{selectedExample.title}</strong>
                </div>
                <span className={styles.exampleBannerMeta}>
                  {selectedExample.stages.length} 个阶段 ·{' '}
                  {countItems(selectedExample)} 个条目
                </span>
              </div>
            ) : null}

            <p className={styles.description}>{selectedOption.description}</p>
            <div className={styles.previewMeta}>
              <span className={styles.pill}>{selectedOption.label}</span>
              {selectedExample?.targetDate ? (
                <span className={styles.pill}>目标日期 {selectedExample.targetDate}</span>
              ) : (
                <span className={styles.pill}>暂不设目标日期</span>
              )}
              {selectedExample?.reading ? (
                <span className={styles.pill}>共 {selectedExample.reading.totalPages} 页</span>
              ) : null}
              {selectedExample?.sprint ? (
                <span className={styles.pill}>
                  目标分 {selectedExample.sprint.targetScore ?? '未设置'}
                </span>
              ) : null}
            </div>

            {selectedExample ? (
              <div className={styles.stageList}>
                {selectedExample.stages.map((stage) => (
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
            ) : null}

            <p className={styles.note}>
              「从空白开始」只会保留这个类型，不会带入示例里的阶段和条目。
            </p>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => onBlank(selectedOption.kind)}
              >
                从空白开始
              </button>
              <button type="button" className={styles.useButton} onClick={handleUseExample}>
                使用这个示例
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.grid}>
            {LEARNING_KIND_OPTIONS.map((option, index) => (
              <KindCard
                key={option.kind}
                option={option}
                buttonRef={index === 0 ? firstCardRef : undefined}
                onOpen={openKind}
              />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
