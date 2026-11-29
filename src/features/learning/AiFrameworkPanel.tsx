import { useEffect, useRef, useState } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import type { LearningGoal } from '../../lib/types';
import {
  AiRequestError,
  describeAiError,
  generateLearningPlan,
} from './ai';
import type { AiConfig } from './aiConfig';
import { applyLearningPlan, type LearningPlan, type PlanApplyMode } from './learning';
import styles from './AiAssistant.module.css';

interface AiFrameworkPanelProps {
  goal: LearningGoal;
  config: AiConfig;
  onSaveGoal: (goal: LearningGoal) => void;
}

export default function AiFrameworkPanel({ goal, config, onSaveGoal }: AiFrameworkPanelProps) {
  const [plan, setPlan] = useState<LearningPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<PlanApplyMode>('merge');
  const [applied, setApplied] = useState('');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setPlan(null);
    setError('');
    setApplied('');
    setConfirmReplace(false);
  }, [goal.id]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const generate = async () => {
    if (loading) {
      return;
    }
    setLoading(true);
    setError('');
    setApplied('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await generateLearningPlan(config, goal, controller.signal);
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
    if (!plan) {
      return;
    }
    onSaveGoal(applyLearningPlan(goal, plan, mode));
    setPlan(null);
    setConfirmReplace(false);
    setApplied(mode === 'replace' ? '已替换为新的学习框架。' : '已合并到现有学习框架。');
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

  return (
    <div className={styles.body}>
      <div className={styles.frameworkIntro}>
        <p className={styles.frameworkText}>
          助手会根据「{goal.title}」生成一份分阶段的小任务清单，先生成预览，再决定合并还是替换。
        </p>
        <button type="button" className={styles.primaryButton} onClick={() => void generate()}>
          {plan ? '重新生成' : '生成学习框架'}
        </button>
      </div>

      {applied ? (
        <p className={styles.success} role="status">
          {applied}
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {loading ? (
        <div className={styles.loadingBox} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <span>正在拆解目标…</span>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => abortRef.current?.abort()}
          >
            取消
          </button>
        </div>
      ) : null}

      {plan ? (
        <div className={styles.planPreview}>
          {plan.summary ? <p className={styles.planSummary}>{plan.summary}</p> : null}
          <ol className={styles.planStages}>
            {plan.stages.map((stage) => (
              <li key={stage.title} className={styles.planStage}>
                <strong>{stage.title}</strong>
                <span>{stage.items.length} 项</span>
                <ul>
                  {stage.items.slice(0, 8).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>

          <div className={styles.modeRow} role="group" aria-label="应用方式">
            <label className={styles.modeOption}>
              <input
                type="radio"
                name="plan-mode"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
              />
              合并到现有框架
            </label>
            <label className={styles.modeOption}>
              <input
                type="radio"
                name="plan-mode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
              />
              替换现有框架
            </label>
          </div>
          {mode === 'replace' ? (
            <p className={styles.planWarning}>
              替换会移除当前所有阶段和完成记录，只保留目标名称、说明和日期。
            </p>
          ) : null}

          <div className={styles.planActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => setPlan(null)}>
              放弃预览
            </button>
            <button type="button" className={styles.primaryButton} onClick={apply}>
              应用框架
            </button>
          </div>
        </div>
      ) : null}

      <p className={styles.footnote}>
        生成结果只保存在当前任务里；应用前不会改动已有进度。
      </p>

      {confirmReplace ? (
        <ConfirmDialog
          title="替换整个学习框架？"
          message="当前所有阶段、小任务和完成记录都会被移除，只保留目标本身。此操作不可撤销。"
          confirmLabel="确认替换"
          danger
          onConfirm={applyNow}
          onCancel={() => setConfirmReplace(false)}
        />
      ) : null}
    </div>
  );
}