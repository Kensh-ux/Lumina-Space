import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ConfirmDialog from '../../lib/ConfirmDialog';
import { useModalFocus } from '../../lib/useModalFocus';
import type { LearningGoal } from '../../lib/types';
import {
  AiRequestError,
  describeAiError,
} from './aiClient';
import type { AiConfig } from './aiConfig';
import {
  MAX_PLAN_PROMPT,
  generateLearningPlan,
  type AiLearningPlan,
} from './framework';
import styles from './Ai.module.css';

interface AiFrameworkDialogProps {
  goals: readonly LearningGoal[];
  initialGoalId: string | null;
  config: AiConfig;
  onApply: (goalId: string, plan: AiLearningPlan, mode: 'merge' | 'replace') => boolean;
  onCreateTask: () => void;
  onClose: () => void;
}

function goalCounts(goal: LearningGoal): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const stage of goal.stages) {
    for (const item of stage.items) {
      total += 1;
      if (item.done) {
        done += 1;
      }
    }
  }
  return { done, total };
}

export default function AiFrameworkDialog({
  goals,
  initialGoalId,
  config,
  onApply,
  onCreateTask,
  onClose,
}: AiFrameworkDialogProps) {
  const firstGoalId =
    initialGoalId && goals.some((goal) => goal.id === initialGoalId)
      ? initialGoalId
      : goals[0]?.id ?? '';
  const [selectedGoalId, setSelectedGoalId] = useState(firstGoalId);
  const [prompt, setPrompt] = useState('');
  const [plan, setPlan] = useState<AiLearningPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const headingId = useId();
  const { dialogRef, handleKeyDown } = useModalFocus();
  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId) ?? null;
  const counts = selectedGoal ? goalCounts(selectedGoal) : null;
  const configured = config.baseUrl.length > 0 && config.model.length > 0;

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || confirmReplace) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [onClose, confirmReplace]);

  useEffect(() => {
    setPlan(null);
    setError('');
    setMode('merge');
  }, [selectedGoalId]);

  const generate = async () => {
    if (!selectedGoal || loading || !configured) {
      return;
    }
    setLoading(true);
    setError('');
    setPlan(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await generateLearningPlan(
        config,
        selectedGoal,
        prompt,
        controller.signal,
      );
      setPlan(result.plan);
    } catch (requestError) {
      if (!(requestError instanceof AiRequestError && requestError.kind === 'abort')) {
        setError(describeAiError(requestError));
      }
    } finally {
      setLoading(false);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const applyNow = () => {
    if (!plan || !selectedGoal) {
      return;
    }
    if (onApply(selectedGoal.id, plan, mode)) {
      onClose();
    } else {
      setError('应用失败，请刷新后再试。');
    }
  };

  const apply = () => {
    if (!plan) {
      return;
    }
    if (mode === 'replace') {
      setConfirmReplace(true);
      return;
    }
    applyNow();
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
        className={`${styles.dialog} ${styles.frameworkDialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.dialogHeader}>
          <div>
            <p className={styles.dialogEyebrow}>AI · 学习框架</p>
            <h2 id={headingId} className={styles.dialogTitle}>
              从现有任务生成框架
            </h2>
            <p className={styles.dialogSubtitle}>
              先选一个任务，再决定要不要给 AI 一句提示词。生成后可以合并或替换。
            </p>
          </div>
          <button type="button" className={styles.closeButton} aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>

        {goals.length === 0 ? (
          <div className={styles.frameworkEmpty}>
            <span aria-hidden="true">🌱</span>
            <p>当前暂无任务，可以新建一个。</p>
            <p className={styles.muted}>AI 生成框架需要一个已有的长期任务作为落点。</p>
            <button type="button" className={styles.primaryButton} onClick={onCreateTask}>
              去新建任务
            </button>
          </div>
        ) : (
          <div className={styles.frameworkBody}>
            <section className={styles.frameworkPickerBlock} aria-label="选择任务">
              <label className={styles.field}>
                <span className={styles.label}>选择任务</span>
                <select
                  className={styles.select}
                  value={selectedGoalId}
                  onChange={(event) => setSelectedGoalId(event.target.value)}
                >
                  {goals.map((goal) => {
                    const entry = goalCounts(goal);
                    return (
                      <option key={goal.id} value={goal.id}>
                        {goal.title}（{entry.done}/{entry.total}）
                      </option>
                    );
                  })}
                </select>
              </label>
              {selectedGoal ? (
                <p className={styles.frameworkTarget}>
                  当前框架：{selectedGoal.stages.length} 个阶段 · {counts?.total ?? 0} 个小任务
                  {selectedGoal.targetDate ? ` · 目标 ${selectedGoal.targetDate}` : ''}
                </p>
              ) : null}
            </section>

            <label className={styles.field}>
              <span className={styles.label}>提示词（可选）</span>
              <textarea
                className={styles.textarea}
                value={prompt}
                maxLength={MAX_PLAN_PROMPT}
                rows={3}
                placeholder="例如：两个月内过完一轮，每天只有晚上两小时；先补基础，再刷真题。"
                onChange={(event) => setPrompt(event.target.value)}
              />
              <span className={styles.charHint}>
                {prompt.length}/{MAX_PLAN_PROMPT}
              </span>
            </label>

            {!configured ? (
              <p className={styles.formError} role="alert">
                还没有配置 AI 接口，请先在助手右上角完成配置。
              </p>
            ) : null}

            <div className={styles.frameworkActions}>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={!configured || loading}
                onClick={() => void generate()}
              >
                {plan ? '重新生成' : '生成学习框架'}
              </button>
              {loading ? (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => abortRef.current?.abort()}
                >
                  停止
                </button>
              ) : null}
              <span className={styles.frameworkNote}>
                离开 AI 页面后，本次生成的预览会消失。
              </span>
            </div>

            {error ? (
              <p className={styles.formError} role="alert">
                {error}
              </p>
            ) : null}

            {loading ? (
              <div className={styles.loadingBox} role="status">
                <span className={styles.spinner} aria-hidden="true" />
                <span>正在拆解这个任务…</span>
              </div>
            ) : null}

            {plan ? (
              <section className={styles.planPreview} aria-label="框架预览">
                {plan.summary ? <p className={styles.planSummary}>{plan.summary}</p> : null}
                <ol className={styles.planStages}>
                  {plan.stages.map((stage) => (
                    <li key={stage.title} className={styles.planStage}>
                      <div className={styles.planStageHead}>
                        <strong>{stage.title}</strong>
                        <span>{stage.items.length} 项</span>
                      </div>
                      <ul>
                        {stage.items.slice(0, 10).map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                        {stage.items.length > 10 ? (
                          <li className={styles.muted}>…另有 {stage.items.length - 10} 项</li>
                        ) : null}
                      </ul>
                    </li>
                  ))}
                </ol>

                <div className={styles.modeRow} role="group" aria-label="应用方式">
                  <label className={styles.modeOption}>
                    <input
                      type="radio"
                      name="framework-mode"
                      checked={mode === 'merge'}
                      onChange={() => setMode('merge')}
                    />
                    合并到现有框架
                  </label>
                  <label className={styles.modeOption}>
                    <input
                      type="radio"
                      name="framework-mode"
                      checked={mode === 'replace'}
                      onChange={() => setMode('replace')}
                    />
                    替换现有框架
                  </label>
                </div>
                {mode === 'replace' ? (
                  <p className={styles.planWarning}>
                    替换会移除当前所有阶段和完成记录，只保留任务名称、说明和日期。
                  </p>
                ) : null}

                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setPlan(null)}
                  >
                    放弃预览
                  </button>
                  <button type="button" className={styles.primaryButton} onClick={apply}>
                    应用到「{selectedGoal?.title}」
                  </button>
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>

      {confirmReplace ? (
        <ConfirmDialog
          title="替换整个学习框架？"
          message="当前所有阶段、小任务和完成记录都会被移除，只保留任务本身。此操作不可撤销。"
          confirmLabel="确认替换"
          danger
          onConfirm={() => {
            setConfirmReplace(false);
            applyNow();
          }}
          onCancel={() => setConfirmReplace(false)}
        />
      ) : null}
    </div>,
    document.body,
  );
}
