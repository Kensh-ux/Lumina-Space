import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import { useAudio } from '../../lib/AudioProvider';
import {
  LEARNING_STAGE_LIMIT,
  type LearningGoal,
  type LearningStage,
} from '../../lib/types';
import {
  addLearningItem,
  addLearningStage,
  canDeleteLearningStage,
  deleteLearningItem,
  deleteLearningStage,
  renameLearningItem,
  renameLearningStage,
  toggleLearningItem,
} from './learning';
import styles from './Learning.module.css';

interface LearningStagesProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  stageId?: string;
  stageLabel?: string;
}

interface RenameItemState {
  stageId: string;
  itemId: string;
}

interface ConfirmTarget {
  kind: 'stage' | 'item';
  stageId: string;
  itemId?: string;
  title: string;
}

function percentOf(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

export function getVisibleLearningStages(
  goal: LearningGoal,
  stageId?: string,
): LearningStage[] {
  if (stageId === undefined) {
    return goal.stages;
  }
  const stage = goal.stages.find((entry) => entry.id === stageId);
  return stage ? [stage] : [];
}

export default function LearningStages({
  goal,
  onSaveGoal,
  stageId,
  stageLabel,
}: LearningStagesProps) {
  const idPrefix = useId();
  const isFiltered = stageId !== undefined;
  const visibleStages = getVisibleLearningStages(goal, stageId);
  const canDeleteStage = canDeleteLearningStage(goal);
  const [addingStage, setAddingStage] = useState(false);
  const [stageDraft, setStageDraft] = useState('');
  const [renamingStageId, setRenamingStageId] = useState<string | null>(null);
  const [stageRenameDraft, setStageRenameDraft] = useState('');
  const [addingItemStageId, setAddingItemStageId] = useState<string | null>(null);
  const [itemDraft, setItemDraft] = useState('');
  const [renamingItem, setRenamingItem] = useState<RenameItemState | null>(null);
  const [itemRenameDraft, setItemRenameDraft] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const { playClick } = useAudio();

  const submitStage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = addLearningStage(goal, stageDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setStageDraft('');
    setAddingStage(false);
    playClick();
  };

  const submitStageRename = (event: FormEvent<HTMLFormElement>, stageId: string) => {
    event.preventDefault();
    const next = renameLearningStage(goal, stageId, stageRenameDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setRenamingStageId(null);
    setStageRenameDraft('');
    playClick();
  };

  const submitItem = (event: FormEvent<HTMLFormElement>, stageId: string) => {
    event.preventDefault();
    const next = addLearningItem(goal, stageId, itemDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setItemDraft('');
    setAddingItemStageId(null);
    playClick();
  };

  const submitItemRename = (event: FormEvent<HTMLFormElement>, state: RenameItemState) => {
    event.preventDefault();
    const next = renameLearningItem(goal, state.stageId, state.itemId, itemRenameDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setRenamingItem(null);
    setItemRenameDraft('');
    playClick();
  };

  return (
    <section
      className={styles.stagesSection}
      aria-label={isFiltered ? '阶段内容' : '学习阶段'}
    >
      <div className={styles.sectionHeading}>
        <div>
          <h2 className={styles.sectionTitle}>
            {isFiltered ? (stageLabel ?? '科目内容') : '学习框架'}
          </h2>
          <p className={styles.sectionHint}>
            {isFiltered
              ? '勾选条目，进度会自动更新'
              : `阶段 ${goal.stages.length} 个 · 按顺序勾选，进度会自动更新`}
          </p>
        </div>
        {!isFiltered ? (
          <button
            type="button"
            className={styles.smallAction}
            onClick={() => setAddingStage((open) => !open)}
            disabled={goal.stages.length >= LEARNING_STAGE_LIMIT}
          >
            + 添加阶段
          </button>
        ) : null}
      </div>

      {isFiltered && visibleStages.length === 0 ? (
        <div className={styles.stageEmpty}>
          <p>这个阶段不存在，可能已经被删除。</p>
        </div>
      ) : null}

      {!isFiltered && goal.stages.length === 0 ? (
        <div className={styles.stageEmpty}>
          <p>还没有阶段。可以手动添加，也可以让右侧助手按目标生成一份框架。</p>
        </div>
      ) : null}

      <div className={styles.stageList}>
        {visibleStages.map((stage) => {
          const index = goal.stages.indexOf(stage);
          const done = stage.items.filter((item) => item.done).length;
          const total = stage.items.length;
          const percent = percentOf(done, total);
          return (
            <article key={stage.id} className={styles.stageCard}>
              <header className={styles.stageHeader}>
                <span className={styles.stageIndex} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className={styles.stageTitleWrap}>
                  {renamingStageId === stage.id ? (
                    <form
                      className={styles.inlineForm}
                      onSubmit={(event) => submitStageRename(event, stage.id)}
                    >
                      <input
                        className={styles.inlineInput}
                        value={stageRenameDraft}
                        maxLength={80}
                        autoFocus
                        aria-label="阶段名称"
                        onChange={(event) => setStageRenameDraft(event.target.value)}
                      />
                      <button type="submit" className={styles.inlineSave}>
                        保存
                      </button>
                      <button
                        type="button"
                        className={styles.inlineCancel}
                        onClick={() => setRenamingStageId(null)}
                      >
                        取消
                      </button>
                    </form>
                  ) : (
                    <>
                      <h3 className={styles.stageTitle}>{stage.title}</h3>
                      <p className={styles.stageMeta}>
                        {done}/{total} 完成 · {percent}%
                      </p>
                    </>
                  )}
                </div>
                <div className={styles.stageActions}>
                  <button
                    type="button"
                    className={styles.iconAction}
                    title="重命名阶段"
                    aria-label={`重命名阶段 ${stage.title}`}
                    onClick={() => {
                      setRenamingStageId(stage.id);
                      setStageRenameDraft(stage.title);
                    }}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className={styles.iconAction}
                    disabled={!canDeleteStage}
                    title={
                      canDeleteStage ? '删除阶段' : '多科目目标至少保留 2 个科目'
                    }
                    aria-label={`删除阶段 ${stage.title}`}
                    onClick={() =>
                      setConfirmTarget({ kind: 'stage', stageId: stage.id, title: stage.title })
                    }
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    className={styles.iconAction}
                    title="添加小任务"
                    aria-label={`在 ${stage.title} 添加小任务`}
                    onClick={() => {
                      setAddingItemStageId(stage.id);
                      setItemDraft('');
                    }}
                  >
                    +
                  </button>
                </div>
              </header>

              <div className={styles.stageBar} aria-hidden="true">
                <span style={{ width: `${percent}%` }} />
              </div>

              <ul className={styles.itemList}>
                {stage.items.map((item) => (
                  <li key={item.id} className={styles.itemRow} data-done={item.done}>
                    <input
                      id={`learning-item-${idPrefix}-${item.id}`}
                      type="checkbox"
                      className={styles.checkbox}
                      checked={item.done}
                      onChange={() => {
                        playClick();
                        onSaveGoal(toggleLearningItem(goal, stage.id, item.id));
                      }}
                    />
                    {renamingItem?.stageId === stage.id && renamingItem.itemId === item.id ? (
                      <form
                        className={styles.inlineForm}
                        onSubmit={(event) => submitItemRename(event, renamingItem)}
                      >
                        <input
                          className={styles.inlineInput}
                          value={itemRenameDraft}
                          maxLength={160}
                          autoFocus
                          aria-label="小任务名称"
                          onChange={(event) => setItemRenameDraft(event.target.value)}
                        />
                        <button type="submit" className={styles.inlineSave}>
                          保存
                        </button>
                        <button
                          type="button"
                          className={styles.inlineCancel}
                          onClick={() => setRenamingItem(null)}
                        >
                          取消
                        </button>
                      </form>
                    ) : (
                      <label
                        htmlFor={`learning-item-${idPrefix}-${item.id}`}
                        className={styles.itemLabel}
                      >
                        {item.title}
                      </label>
                    )}
                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.iconAction}
                        title="重命名小任务"
                        aria-label={`重命名 ${item.title}`}
                        onClick={() => {
                          setRenamingItem({ stageId: stage.id, itemId: item.id });
                          setItemRenameDraft(item.title);
                        }}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        className={styles.iconAction}
                        title="删除小任务"
                        aria-label={`删除 ${item.title}`}
                        onClick={() =>
                          setConfirmTarget({
                            kind: 'item',
                            stageId: stage.id,
                            itemId: item.id,
                            title: item.title,
                          })
                        }
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {addingItemStageId === stage.id ? (
                <form className={styles.addItemForm} onSubmit={(event) => submitItem(event, stage.id)}>
                  <input
                    className={styles.inlineInput}
                    value={itemDraft}
                    maxLength={160}
                    autoFocus
                    placeholder="例如：掌握 while 循环"
                    aria-label="新小任务"
                    onChange={(event) => setItemDraft(event.target.value)}
                  />
                  <button type="submit" className={styles.inlineSave}>
                    添加
                  </button>
                  <button
                    type="button"
                    className={styles.inlineCancel}
                    onClick={() => setAddingItemStageId(null)}
                  >
                    取消
                  </button>
                </form>
              ) : null}

              {stage.items.length === 0 && addingItemStageId !== stage.id ? (
                <p className={styles.stageEmptyText}>这个阶段还没有小任务。</p>
              ) : null}
            </article>
          );
        })}
      </div>

      {!isFiltered && addingStage ? (
        <form className={styles.addStageForm} onSubmit={submitStage}>
          <input
            className={styles.inlineInput}
            value={stageDraft}
            maxLength={80}
            autoFocus
            placeholder="新阶段，例如：基础语法与变量"
            aria-label="新阶段名称"
            onChange={(event) => setStageDraft(event.target.value)}
          />
          <button type="submit" className={styles.inlineSave}>
            添加阶段
          </button>
          <button type="button" className={styles.inlineCancel} onClick={() => setAddingStage(false)}>
            取消
          </button>
        </form>
      ) : null}

      {confirmTarget ? (
        <ConfirmDialog
          title={confirmTarget.kind === 'stage' ? '删除这个阶段？' : '删除这个小任务？'}
          message={`「${confirmTarget.title}」会被永久移除，${
            confirmTarget.kind === 'stage' ? '阶段里的小任务也会一起删除。' : '完成记录也会一起删除。'
          }`}
          confirmLabel="删除"
          danger
          onConfirm={() => {
            if (confirmTarget.kind === 'stage') {
              onSaveGoal(deleteLearningStage(goal, confirmTarget.stageId));
            } else if (confirmTarget.itemId) {
              onSaveGoal(
                deleteLearningItem(goal, confirmTarget.stageId, confirmTarget.itemId),
              );
            }
            setConfirmTarget(null);
          }}
          onCancel={() => setConfirmTarget(null)}
        />
      ) : null}
    </section>
  );
}