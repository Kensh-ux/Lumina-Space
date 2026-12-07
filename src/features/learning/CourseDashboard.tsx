import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  type LearningGoal,
} from '../../lib/types';
import {
  addLearningStage,
  getNextLearningItems,
  getStageProgress,
  toggleLearningItem,
} from './learning';
import DashboardHeader from './DashboardHeader';
import LearningPulse from './LearningPulse';
import LearningStages from './LearningStages';
import styles from './Dashboard.module.css';

interface CourseDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function CourseDashboard({
  goal,
  onSaveGoal,
  onEdit,
  onDelete,
}: CourseDashboardProps) {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [addingModule, setAddingModule] = useState(false);
  const [moduleDraft, setModuleDraft] = useState('');
  const stageProgress = getStageProgress(goal);
  const nextItem = getNextLearningItems(goal, 1)[0] ?? null;
  const selected =
    goal.stages.find((stage) => stage.id === selectedStageId) ?? goal.stages[0] ?? null;

  const submitModule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = addLearningStage(goal, moduleDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setModuleDraft('');
    setAddingModule(false);
  };

  return (
    <article
      className={`${styles.dashboardShell} ${styles.courseDashboard}`}
      aria-label={`任务 ${goal.title}`}
    >
      <DashboardHeader goal={goal} eyebrow="课程 · 公开课" onEdit={onEdit} onDelete={onDelete} />

      {goal.stages.length === 0 ? (
        <section className={styles.viewEmpty}>
          <span className={styles.emptyGlyph} aria-hidden="true">
            🎓
          </span>
          <h3>这门课还没有模块</h3>
          <p>先建立第一个模块，再把每一讲的条目补进去。</p>
          <form className={styles.addSubjectForm} onSubmit={submitModule}>
            <input
              className={styles.field}
              value={moduleDraft}
              maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
              placeholder="模块名称，例如：第一周"
              aria-label="新模块名称"
              onChange={(event) => setModuleDraft(event.target.value)}
            />
            <button type="submit" className={styles.primaryBtn}>
              添加模块
            </button>
          </form>
        </section>
      ) : (
        <>
          <section className={styles.nextLecture} aria-label="下一讲">
            <p className={styles.nextLectureLabel}>下一讲</p>
            {nextItem ? (
              <div className={styles.nextLectureRow}>
                <input
                  id={`course-next-${nextItem.item.id}`}
                  type="checkbox"
                  className={styles.checkbox}
                  checked={nextItem.item.done}
                  onChange={() =>
                    onSaveGoal(toggleLearningItem(goal, nextItem.stageId, nextItem.item.id))
                  }
                />
                <label htmlFor={`course-next-${nextItem.item.id}`}>
                  <strong>{nextItem.item.title}</strong>
                  <span>{nextItem.stageTitle}</span>
                </label>
              </div>
            ) : (
              <p className={styles.softEmpty}>这门课的小任务都完成了。</p>
            )}
          </section>

          <LearningPulse goal={goal} />

          <div className={styles.courseLayout}>
            <div className={styles.courseOutlineColumn}>
              <div className={styles.courseTrack} aria-label="模块进度轨道">
                {goal.stages.map((stage, index) => {
                  const entry = stageProgress[index];
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      className={styles.courseTrackSegment}
                      data-current={selected?.id === stage.id ? 'true' : 'false'}
                      title={`${stage.title}：${entry.done}/${entry.total}`}
                      aria-label={`第 ${index + 1} 模块 ${stage.title}，完成 ${entry.percent}%`}
                      onClick={() => setSelectedStageId(stage.id)}
                    >
                      <span
                        className={styles.courseTrackFill}
                        style={{ width: `${entry.percent}%` }}
                      />
                      <span className={styles.courseTrackIndex}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </button>
                  );
                })}
              </div>

              <ol className={styles.courseOutline}>
                {goal.stages.map((stage, index) => {
                  const entry = stageProgress[index];
                  const nextLecture = stage.items.find((item) => !item.done);
                  return (
                    <li
                      key={stage.id}
                      className={styles.courseModule}
                      data-current={selected?.id === stage.id ? 'true' : 'false'}
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <button
                        type="button"
                        className={styles.courseModuleButton}
                        aria-current={selected?.id === stage.id ? 'true' : undefined}
                        onClick={() => setSelectedStageId(stage.id)}
                      >
                        <span className={styles.courseModuleIndex}>
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className={styles.courseModuleBody}>
                          <span className={styles.courseModuleTitle}>{stage.title}</span>
                          <span className={styles.courseModuleMeta}>
                            {entry.done}/{entry.total} · {entry.percent}%
                          </span>
                          <span className={styles.courseModuleNext}>
                            {nextLecture ? `下一讲：${nextLecture.title}` : '本模块已完成'}
                          </span>
                          <span className={styles.courseModuleBar} aria-hidden="true">
                            <span style={{ width: `${entry.percent}%` }} />
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {addingModule ? (
                <form className={styles.addSubjectForm} onSubmit={submitModule}>
                  <input
                    className={styles.field}
                    value={moduleDraft}
                    maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
                    autoFocus
                    placeholder="新模块名称"
                    aria-label="新模块名称"
                    onChange={(event) => setModuleDraft(event.target.value)}
                  />
                  <button type="submit" className={styles.primaryBtn}>
                    添加模块
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setAddingModule(false)}
                  >
                    取消
                  </button>
                </form>
              ) : (
                <div className={styles.addSubjectRow}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setAddingModule(true)}
                  >
                    + 添加模块
                  </button>
                </div>
              )}
            </div>

            <section className={styles.courseDetail} aria-label="模块内容">
              {selected ? (
                <LearningStages
                  goal={goal}
                  onSaveGoal={onSaveGoal}
                  stageId={selected.id}
                  stageLabel="讲次"
                />
              ) : (
                <p className={styles.softEmpty}>选择一个模块查看讲次。</p>
              )}
            </section>
          </div>
        </>
      )}
    </article>
  );
}