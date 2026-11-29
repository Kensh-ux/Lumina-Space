import { useEffect, useRef, useState } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import { useAudio } from '../../lib/AudioProvider';
import type { LearningGoal } from '../../lib/types';
import AiAssistant from './AiAssistant';
import FrameworkPicker from './FrameworkPicker';
import GoalDashboard from './GoalDashboard';
import GoalEditor from './GoalEditor';
import {
  createLearningGoal,
  getLearningProgress,
  updateLearningGoal,
  type LearningGoalInput,
} from './learning';
import styles from './Learning.module.css';

interface LearningViewProps {
  goals: readonly LearningGoal[];
  selectedGoalId: string | null;
  createRequest: number;
  onSelectGoal: (id: string) => void;
  onSaveGoal: (goal: LearningGoal) => void;
  onDeleteGoal: (id: string) => void;
}

type EditorState = { mode: 'create' } | { mode: 'edit'; goal: LearningGoal } | null;

export default function LearningView({
  goals,
  selectedGoalId,
  createRequest,
  onSelectGoal,
  onSaveGoal,
  onDeleteGoal,
}: LearningViewProps) {
  const [editor, setEditor] = useState<EditorState>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LearningGoal | null>(null);
  const [aiOpen, setAiOpen] = useState(
    () => !window.matchMedia('(max-width: 1439px)').matches,
  );
  const tabsRef = useRef<HTMLElement>(null);
  const { playClick } = useAudio();

  useEffect(() => {
    if (createRequest > 0) {
      setPickerOpen(true);
    }
  }, [createRequest]);

  const activeGoal =
    goals.find((goal) => goal.id === selectedGoalId) ?? (goals.length > 0 ? goals[0] : null);

  useEffect(() => {
    const tabs = tabsRef.current;
    const active = tabs?.querySelector<HTMLElement>('[data-active="true"]');
    if (!tabs || !active) {
      return;
    }
    const left = active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
    tabs.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [activeGoal?.id]);

  const handleSave = (input: LearningGoalInput) => {
    if (editor?.mode === 'edit') {
      const next = updateLearningGoal(editor.goal, input);
      onSaveGoal(next);
      onSelectGoal(next.id);
    } else {
      const next = createLearningGoal(input);
      if (next) {
        onSaveGoal(next);
        onSelectGoal(next.id);
      }
    }
    setEditor(null);
  };

  const handleCreateFromFramework = (goal: LearningGoal) => {
    onSaveGoal(goal);
    onSelectGoal(goal.id);
    setPickerOpen(false);
  };

  const handleCustom = () => {
    setPickerOpen(false);
    setEditor({ mode: 'create' });
  };

  const confirmDelete = () => {
    if (!deleteTarget) {
      return;
    }
    const targetId = deleteTarget.id;
    onDeleteGoal(targetId);
    const next = goals.find((goal) => goal.id !== targetId);
    if (next) {
      onSelectGoal(next.id);
    }
    setDeleteTarget(null);
  };

  return (
    <section className={styles.learning} aria-label="任务">
      <div className={styles.workspace}>
        <header className={styles.pageHeader}>
          <div className={styles.headerCopy}>
            <p className={styles.eyebrow}>长期任务</p>
            <h1 className={styles.pageTitle}>任务</h1>
            <p className={styles.pageSubtitle}>
              把一件长期要做的事，拆成今天能推进的一小步。
            </p>
          </div>
          <div className={styles.pageHeaderActions}>
            <span className={styles.headerCount}>{goals.length} 个任务</span>
            <button
              type="button"
              className={styles.primaryAction}
              onClick={() => {
                playClick();
                setPickerOpen(true);
              }}
            >
              + 新建任务
            </button>
          </div>
        </header>

        {goals.length > 0 ? (
          <nav ref={tabsRef} className={styles.goalTabs} aria-label="任务列表">
            {goals.map((goal) => {
              const progress = getLearningProgress(goal);
              return (
                <button
                  key={goal.id}
                  type="button"
                  className={styles.goalTab}
                  data-active={goal.id === activeGoal?.id}
                  aria-current={goal.id === activeGoal?.id ? 'true' : undefined}
                  onClick={() => {
                    playClick();
                    onSelectGoal(goal.id);
                  }}
                >
                  <span className={styles.goalTabTitle}>{goal.title}</span>
                  <span className={styles.goalTabMeta}>{progress.percent}%</span>
                  <span className={styles.goalTabBar} aria-hidden="true">
                    <span style={{ width: `${progress.percent}%` }} />
                  </span>
                </button>
              );
            })}
          </nav>
        ) : null}

        <div className={styles.dashboardScroll}>
          {activeGoal ? (
            <GoalDashboard
              goal={activeGoal}
              onSaveGoal={onSaveGoal}
              onEdit={() => setEditor({ mode: 'edit', goal: activeGoal })}
              onDelete={() => setDeleteTarget(activeGoal)}
            />
          ) : (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon} aria-hidden="true">
                🌱
              </span>
              <h2 className={styles.emptyTitle}>从一件想认真做的事开始</h2>
              <p className={styles.emptyText}>
                可以是一门课、一次考试，也可以是一个想学很久的技能。先选一个框架看看完整示例，再慢慢改成自己的。
              </p>
              <button
                type="button"
                className={styles.primaryAction}
                onClick={() => setPickerOpen(true)}
              >
                选一个框架开始
              </button>
            </div>
          )}
        </div>
      </div>

      {activeGoal && aiOpen ? (
        <AiAssistant
          goal={activeGoal}
          onSaveGoal={onSaveGoal}
          onClose={() => setAiOpen(false)}
        />
      ) : null}

      {activeGoal && !aiOpen ? (
        <button
          type="button"
          className={styles.aiToggle}
          aria-label="打开 AI 助手"
          onClick={() => {
            playClick();
            setAiOpen(true);
          }}
        >
          <span aria-hidden="true">✦</span>
          <span className={styles.aiToggleLabel}>AI 助手</span>
        </button>
      ) : null}

      {pickerOpen ? (
        <FrameworkPicker
          onClose={() => setPickerOpen(false)}
          onCreate={handleCreateFromFramework}
          onCustom={handleCustom}
        />
      ) : null}

      {editor ? (
        <GoalEditor
          key={editor.mode === 'edit' ? editor.goal.id : 'new'}
          goal={editor.mode === 'edit' ? editor.goal : undefined}
          onCancel={() => setEditor(null)}
          onSave={handleSave}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="删除这个任务？"
          message={`「${deleteTarget.title}」的阶段和完成记录都会被删除，此操作不可撤销。`}
          confirmLabel="删除任务"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </section>
  );
}