import { useState } from 'react';
import type { FormEvent } from 'react';
import { LEARNING_STAGE_TITLE_MAX_LENGTH, type LearningGoal } from '../../lib/types';
import {
  addLearningStage,
  getLearningProgress,
  getNextLearningItems,
  getStageProgress,
  toggleLearningItem,
} from './learning';
import DashboardHeader from './DashboardHeader';
import LearningPulse from './LearningPulse';
import LearningStages from './LearningStages';
import styles from './Dashboard.module.css';

interface SkillDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

type SkillNodeState = 'done' | 'current' | 'todo';

function getNodeState(done: number, total: number, isCurrent: boolean): SkillNodeState {
  if (total > 0 && done >= total) {
    return 'done';
  }
  return isCurrent ? 'current' : 'todo';
}

export default function SkillDashboard({
  goal,
  onSaveGoal,
  onEdit,
  onDelete,
}: SkillDashboardProps) {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [addingStage, setAddingStage] = useState(false);
  const [stageDraft, setStageDraft] = useState('');
  const progress = getLearningProgress(goal);
  const stageProgress = getStageProgress(goal);
  const current =
    stageProgress.find((entry) => entry.total === 0 || entry.done < entry.total) ??
    stageProgress.at(-1) ??
    null;
  const selected =
    stageProgress.find((entry) => entry.stageId === selectedStageId) ?? current;
  const nextItems = getNextLearningItems(goal, 3);
  const level = Math.min(5, Math.max(1, Math.ceil(progress.percent / 20)));

  const submitStage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = addLearningStage(goal, stageDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setStageDraft('');
    setAddingStage(false);
  };

  return (
    <article className={`${styles.dashboardShell} ${styles.skillDashboard}`} aria-label={`任务 ${goal.title}`}>
      <DashboardHeader goal={goal} eyebrow="小目标 · 语言技能" onEdit={onEdit} onDelete={onDelete} />

      {goal.stages.length === 0 ? (
        <section className={styles.viewEmpty}>
          <span className={styles.emptyGlyph} aria-hidden="true">
            🧗
          </span>
          <h3>还没有技能关卡</h3>
          <p>先添加第一关，再把要掌握的知识点拆成小任务。</p>
          <form className={styles.addSubjectForm} onSubmit={submitStage}>
            <input
              className={styles.field}
              value={stageDraft}
              maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
              placeholder="第一关，例如：基础语法"
              aria-label="新关卡名称"
              onChange={(event) => setStageDraft(event.target.value)}
            />
            <button type="submit" className={styles.primaryBtn}>
              添加关卡
            </button>
          </form>
        </section>
      ) : (
        <>
          <section className={styles.skillOverview} aria-label="技能进度">
            <div>
              <strong>{progress.percent}%</strong>
              <span>总进度</span>
            </div>
            <div>
              <strong>
                {progress.done}/{progress.total}
              </strong>
              <span>已完成</span>
            </div>
            <div>
              <strong>{current?.stageTitle ?? '—'}</strong>
              <span>当前关卡</span>
            </div>
          </section>

          <section className={styles.skillRank} aria-label="技能等级">
            <span className={styles.skillRankBadge}>LV {level}</span>
            <span className={styles.skillRankTrack} aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => (
                <span
                  key={index}
                  data-active={progress.percent >= (index + 1) * 20 ? 'true' : 'false'}
                />
              ))}
            </span>
            <span className={styles.skillRankLabel}>
              已掌握 {progress.percent}% · 每 20% 升一级
            </span>
          </section>

          <LearningPulse goal={goal} />

          <div className={styles.skillLayout}>
            <ol className={styles.skillPath}>
              {goal.stages.map((stage, index) => {
                const entry = stageProgress[index];
                const state = getNodeState(
                  entry.done,
                  entry.total,
                  entry.stageId === current?.stageId,
                );
                return (
                  <li
                    key={stage.id}
                    className={styles.skillNode}
                    data-state={state}
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <button
                      type="button"
                      className={styles.skillNodeButton}
                      aria-current={selected?.stageId === stage.id ? 'step' : undefined}
                      onClick={() => setSelectedStageId(stage.id)}
                    >
                      <span className={styles.skillNodeDot} aria-hidden="true">
                        {state === 'done' ? '✓' : String(index + 1).padStart(2, '0')}
                      </span>
                      <span className={styles.skillNodeBody}>
                        <span className={styles.skillNodeTitle}>{stage.title}</span>
                        <span className={styles.skillNodeMeta}>
                          {entry.done}/{entry.total} · {entry.percent}%
                          {state === 'current' ? ' · 当前关卡' : ''}
                        </span>
                        <span className={styles.skillNodeBar} aria-hidden="true">
                          <span style={{ width: `${entry.percent}%` }} />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <aside className={styles.skillSide}>
              <section className={styles.nextCard} aria-label="下一关任务">
                <div className={styles.sectionHead}>
                  <h3 className={styles.sectionTitle}>下一关</h3>
                  <span className={styles.sectionHint}>先做最近的三项</span>
                </div>
                {nextItems.length === 0 ? (
                  <p className={styles.softEmpty}>全部完成了，给自己一点奖励。</p>
                ) : (
                  <ul className={styles.nextList}>
                    {nextItems.map(({ stageId, stageTitle, item }) => (
                      <li key={item.id} className={styles.nextRow}>
                        <input
                          id={`skill-next-${item.id}`}
                          type="checkbox"
                          className={styles.checkbox}
                          checked={item.done}
                          onChange={() => onSaveGoal(toggleLearningItem(goal, stageId, item.id))}
                        />
                        <label htmlFor={`skill-next-${item.id}`}>
                          <span>{item.title}</span>
                          <small>{stageTitle}</small>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>

          {selected ? (
            <section className={styles.skillDetail} aria-label="关卡内容">
              <LearningStages
                goal={goal}
                onSaveGoal={onSaveGoal}
                stageId={selected.stageId}
                stageLabel="关卡内容"
              />
            </section>
          ) : null}

          <details className={styles.manageDetails}>
            <summary>管理关卡</summary>
            <LearningStages goal={goal} onSaveGoal={onSaveGoal} />
          </details>

          {addingStage ? (
            <form className={styles.addSubjectForm} onSubmit={submitStage}>
              <input
                className={styles.field}
                value={stageDraft}
                maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
                autoFocus
                placeholder="新关卡名称"
                aria-label="新关卡名称"
                onChange={(event) => setStageDraft(event.target.value)}
              />
              <button type="submit" className={styles.primaryBtn}>
                添加关卡
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setAddingStage(false)}
              >
                取消
              </button>
            </form>
          ) : (
            <div className={styles.addSubjectRow}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setAddingStage(true)}
              >
                + 添加关卡
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
}