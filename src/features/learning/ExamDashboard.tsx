import { useState } from 'react';
import type { FormEvent } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import {
  LEARNING_EXAM_MIN_STAGES,
  LEARNING_STAGE_LIMIT,
  LEARNING_STAGE_TITLE_MAX_LENGTH,
  type LearningGoal,
  type LearningStage,
} from '../../lib/types';
import {
  addLearningStage,
  canDeleteLearningStage,
  deleteLearningStage,
  getDaysUntil,
  getLearningProgress,
  getReviewLearningItems,
  getStageProgress,
  isLearningItemDueForReview,
  markLearningItemReviewed,
  renameLearningStage,
  type StageProgress,
} from './learning';
import DashboardHeader from './DashboardHeader';
import ExamSubjectView from './ExamSubjectView';
import LearningPulse from './LearningPulse';
import styles from './Dashboard.module.css';

interface ExamDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

function formatDoneDate(value: string | null): string {
  return value ? value.slice(0, 10).replaceAll('-', '.') : '—';
}

function formatRemaining(days: number | null): string {
  if (days === null) {
    return '未设日期';
  }
  if (days < 0) {
    return `已过期 ${Math.abs(days)} 天`;
  }
  if (days === 0) {
    return '就是今天';
  }
  return `${days} 天`;
}

function ExamOverview({ goal }: { goal: LearningGoal }) {
  const progress = getLearningProgress(goal);
  const dueCount = getReviewLearningItems(goal, Number.MAX_SAFE_INTEGER).length;
  const days = getDaysUntil(goal.targetDate);
  const stageProgress = getStageProgress(goal);

  return (
    <section className={styles.examOverview} aria-label="考试总览">
      <div className={styles.examRingWrap}>
        <svg
          className={styles.examRing}
          viewBox="0 0 96 96"
          role="img"
          aria-label={`总进度 ${progress.percent}%`}
        >
          <circle className={styles.examRingTrack} cx="48" cy="48" r="40" pathLength="100" />
          <circle
            className={styles.examRingValue}
            cx="48"
            cy="48"
            r="40"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - progress.percent}
          />
        </svg>
        <div className={styles.examRingText}>
          <strong>{progress.percent}%</strong>
          <span>总进度</span>
        </div>
      </div>
      <div className={styles.examStats}>
        <div className={styles.examStat}>
          <strong>{goal.stages.length}</strong>
          <span>科目</span>
        </div>
        <div className={styles.examStat}>
          <strong>{dueCount}</strong>
          <span>待复习</span>
        </div>
        <div className={styles.examStat}>
          <strong>{formatRemaining(days)}</strong>
          <span>距离考试</span>
        </div>
        <div className={styles.examStat}>
          <strong>
            {progress.done}/{progress.total}
          </strong>
          <span>小任务完成</span>
        </div>
      </div>
      {goal.stages.length > 0 ? (
        <div className={styles.examSpectrum}>
          <div className={styles.examSpectrumHead}>
            <span>科目分布</span>
            <span>宽度按条目数 · 亮色为已完成</span>
          </div>
          <div
            className={styles.examSpectrumBar}
            role="img"
            aria-label="各科目的完成比例"
          >
            {stageProgress.map((entry) => (
              <span
                key={entry.stageId}
                className={styles.examSpectrumSeg}
                style={{ flexGrow: Math.max(1, entry.total) }}
                title={`${entry.stageTitle}：${entry.done}/${entry.total}`}
              >
                <span style={{ width: `${entry.percent}%` }} />
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function SubjectCard({
  goal,
  stage,
  index,
  entry,
  onOpen,
  onSaveGoal,
  onDeleteRequest,
}: {
  goal: LearningGoal;
  stage: LearningStage;
  index: number;
  entry: StageProgress;
  onOpen: () => void;
  onSaveGoal: (goal: LearningGoal) => void;
  onDeleteRequest: (stage: LearningStage) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const stageDue = stage.items.filter((item) => isLearningItemDueForReview(item)).length;
  const canDelete = canDeleteLearningStage(goal);

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = renameLearningStage(goal, stage.id, renameDraft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setRenaming(false);
    setRenameDraft('');
  };

  return (
    <article
      className={styles.subjectCard}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {renaming ? (
        <form className={styles.subjectRenameForm} onSubmit={submitRename}>
          <input
            className={styles.field}
            value={renameDraft}
            maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
            autoFocus
            aria-label="科目名称"
            onChange={(event) => setRenameDraft(event.target.value)}
          />
          <button type="submit" className={styles.miniPrimary}>
            保存
          </button>
          <button
            type="button"
            className={styles.miniGhost}
            onClick={() => setRenaming(false)}
          >
            取消
          </button>
        </form>
      ) : (
        <button type="button" className={styles.subjectOpen} onClick={onOpen}>
          <span className={styles.subjectTop}>
            <span className={styles.subjectIndex}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className={styles.subjectName}>{stage.title}</span>
          </span>
          <span className={styles.subjectNumbers}>
            {entry.done}/{entry.total} · {entry.percent}%
          </span>
          <span className={styles.subjectBar} aria-hidden="true">
            <span style={{ width: `${entry.percent}%` }} />
          </span>
          <span className={styles.subjectReview}>
            {stageDue > 0 ? `${stageDue} 个待复习` : '暂无待复习'}
          </span>
        </button>
      )}
      <div className={styles.subjectActions}>
        <button
          type="button"
          className={styles.iconTextButton}
          onClick={() => {
            setRenaming(true);
            setRenameDraft(stage.title);
          }}
        >
          编辑名称
        </button>
        <button
          type="button"
          className={styles.iconTextButtonDanger}
          disabled={!canDelete}
          title={canDelete ? '删除科目' : '多科目目标至少保留 2 个科目'}
          onClick={() => onDeleteRequest(stage)}
        >
          删除
        </button>
      </div>
    </article>
  );
}

function ExamSubjects({
  goal,
  onOpenSubject,
  onSaveGoal,
}: {
  goal: LearningGoal;
  onOpenSubject: (stageId: string) => void;
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const stageProgress = getStageProgress(goal);
  const canDelete = canDeleteLearningStage(goal);
  const minStageHint = goal.stages.length <= LEARNING_EXAM_MIN_STAGES;
  const [deleteTarget, setDeleteTarget] = useState<LearningStage | null>(null);

  return (
    <section className={styles.examSection} aria-label="科目列表">
      <div className={styles.sectionHead}>
        <div>
          <h3 className={styles.sectionTitle}>科目</h3>
          <p className={styles.sectionHint}>
            {goal.stages.length} / {LEARNING_STAGE_LIMIT} 个科目 ·{' '}
            {minStageHint ? '多科目目标至少保留 2 个科目' : '点击科目卡片进入子界面'}
          </p>
        </div>
      </div>
      {goal.stages.length === 0 ? (
        <p className={styles.softEmpty}>还没有科目，先添加两个以上科目。</p>
      ) : (
        <div className={styles.subjectGrid}>
          {goal.stages.map((stage, index) => (
            <SubjectCard
              key={stage.id}
              goal={goal}
              stage={stage}
              index={index}
              entry={stageProgress[index]}
              onOpen={() => onOpenSubject(stage.id)}
              onSaveGoal={onSaveGoal}
              onDeleteRequest={setDeleteTarget}
            />
          ))}
        </div>
      )}
      {deleteTarget ? (
        <ConfirmDialog
          title="删除这个科目？"
          message={`「${deleteTarget.title}」下的所有小任务和复习记录都会一起删除。多科目目标至少保留 ${LEARNING_EXAM_MIN_STAGES} 个科目。`}
          confirmLabel="删除科目"
          danger
          onConfirm={() => {
            if (canDelete) {
              onSaveGoal(deleteLearningStage(goal, deleteTarget.id));
            }
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </section>
  );
}

function ExamReview({
  goal,
  onSaveGoal,
}: {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const reviewItems = getReviewLearningItems(goal, 5);

  return (
    <section className={styles.examSection} aria-label="待复习">
      <div className={styles.sectionHead}>
        <div>
          <h3 className={styles.sectionTitle}>待复习</h3>
          <p className={styles.sectionHint}>完成满 7 天后回到这里 · 显示前 5 条</p>
        </div>
      </div>
      {reviewItems.length === 0 ? (
        <p className={styles.softEmpty}>暂无待复习条目。完成的小任务 7 天后会回到这里。</p>
      ) : (
        <ul className={styles.reviewList}>
          {reviewItems.map(({ stageId, stageTitle, item }) => (
            <li key={item.id} className={styles.reviewRow}>
              <span className={styles.reviewStage}>{stageTitle}</span>
              <span className={styles.reviewTitle}>{item.title}</span>
              <span className={styles.reviewDate}>{formatDoneDate(item.completedAt)}</span>
              <button
                type="button"
                className={styles.reviewAction}
                onClick={() => onSaveGoal(markLearningItemReviewed(goal, stageId, item.id))}
              >
                已复习
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExamAddSubject({
  goal,
  onSaveGoal,
}: {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = addLearningStage(goal, draft);
    if (next !== goal) {
      onSaveGoal(next);
    }
    setDraft('');
    setAdding(false);
  };

  return (
    <section className={styles.examAdd} aria-label="添加科目">
      {adding ? (
        <form className={styles.addSubjectForm} onSubmit={submit}>
          <input
            className={styles.field}
            value={draft}
            maxLength={LEARNING_STAGE_TITLE_MAX_LENGTH}
            autoFocus
            placeholder="科目名称，例如：数据结构"
            aria-label="新科目名称"
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className={styles.primaryBtn}>
            添加科目
          </button>
          <button type="button" className={styles.secondaryBtn} onClick={() => setAdding(false)}>
            取消
          </button>
        </form>
      ) : (
        <div className={styles.addSubjectRow}>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={goal.stages.length >= LEARNING_STAGE_LIMIT}
            onClick={() => setAdding(true)}
          >
            + 添加科目
          </button>
          <span className={styles.limitHint}>
            {goal.stages.length >= LEARNING_STAGE_LIMIT
              ? `最多 ${LEARNING_STAGE_LIMIT} 个科目`
              : `还可添加 ${LEARNING_STAGE_LIMIT - goal.stages.length} 个科目`}
          </span>
        </div>
      )}
    </section>
  );
}

export default function ExamDashboard({ goal, onSaveGoal, onEdit, onDelete }: ExamDashboardProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const selectedSubject = selectedSubjectId
    ? goal.stages.find((stage) => stage.id === selectedSubjectId)
    : null;

  if (selectedSubject) {
    return (
      <ExamSubjectView
        goal={goal}
        stageId={selectedSubject.id}
        onBack={() => setSelectedSubjectId(null)}
        onSaveGoal={onSaveGoal}
      />
    );
  }

  return (
    <article className={styles.dashboardShell} aria-label={`任务 ${goal.title}`}>
      <DashboardHeader goal={goal} eyebrow="大目标 · 多科目" onEdit={onEdit} onDelete={onDelete} />
      <ExamOverview goal={goal} />
      <LearningPulse goal={goal} />
      <ExamSubjects
        goal={goal}
        onOpenSubject={setSelectedSubjectId}
        onSaveGoal={onSaveGoal}
      />
      <ExamReview goal={goal} onSaveGoal={onSaveGoal} />
      <ExamAddSubject goal={goal} onSaveGoal={onSaveGoal} />
    </article>
  );
}