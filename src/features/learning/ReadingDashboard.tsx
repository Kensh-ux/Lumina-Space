import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import {
  LEARNING_READING_NOTE_MAX_LENGTH,
  type LearningGoal,
  type ReadingNote,
  type ReadingState,
} from '../../lib/types';
import {
  addReadingNote,
  deleteReadingNote,
  getDaysUntil,
  getReadingProgress,
  getStageProgress,
  updateReadingPage,
} from './learning';
import DashboardHeader from './DashboardHeader';
import LearningPulse from './LearningPulse';
import LearningStages from './LearningStages';
import styles from './Dashboard.module.css';

interface ReadingDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

type ReadingProgress = NonNullable<ReturnType<typeof getReadingProgress>>;

export function getRecentReadingNotes(
  notes: readonly ReadingNote[],
  limit = 5,
): ReadingNote[] {
  return [...notes]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, Math.max(0, limit));
}

function formatNoteDate(value: string): string {
  return value.slice(0, 10).replaceAll('-', '.');
}

function notePageLabel(page: number | null | undefined): string {
  return page === undefined || page === null ? '未标页码' : `第 ${page} 页`;
}

function ReadingPagePlate({
  goal,
  reading,
  progress,
  onSaveGoal,
}: {
  goal: LearningGoal;
  reading: ReadingState;
  progress: ReadingProgress;
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const [pageDraft, setPageDraft] = useState(String(reading.currentPage));
  const days = getDaysUntil(goal.targetDate);
  const dailyPages =
    days !== null && days > 0 && progress.remainingPages > 0
      ? Math.ceil(progress.remainingPages / days)
      : null;

  useEffect(() => {
    setPageDraft(String(reading.currentPage));
  }, [goal.id, reading.currentPage]);

  const applyPage = (value: number) => {
    const next = Math.max(0, Math.min(reading.totalPages, Math.round(value)));
    setPageDraft(String(next));
    if (next !== reading.currentPage) {
      onSaveGoal(updateReadingPage(goal, next));
    }
  };

  const submitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number.parseInt(pageDraft, 10);
    if (Number.isFinite(value)) {
      applyPage(value);
    } else {
      setPageDraft(String(reading.currentPage));
    }
  };

  return (
    <div className={styles.readingPagePlate}>
      <p className={styles.readingKicker}>当前页</p>
      <p className={styles.readingPageNumber}>
        <strong>{reading.currentPage}</strong>
        <span>/ {reading.totalPages}</span>
      </p>
      <div className={styles.readingProgress} aria-hidden="true">
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      <p className={styles.readingRemaining}>
        还剩 {progress.remainingPages} 页 · 已读 {progress.percent}%
      </p>
      {dailyPages !== null ? (
        <p className={styles.readingPace}>
          按目标日期，每天约读 <strong>{dailyPages}</strong> 页
        </p>
      ) : null}
      <form className={styles.pageControls} onSubmit={submitPage}>
        <button
          type="button"
          className={styles.pageStep}
          aria-label="上一页"
          disabled={reading.currentPage <= 0}
          onClick={() => applyPage(reading.currentPage - 1)}
        >
          −
        </button>
        <label className={styles.pageInputWrap}>
          跳至第
          <input
            className={styles.pageInput}
            type="number"
            min={0}
            max={reading.totalPages}
            value={pageDraft}
            aria-label="当前页码"
            onChange={(event) => setPageDraft(event.target.value)}
            onBlur={() => {
              const value = Number.parseInt(pageDraft, 10);
              if (Number.isFinite(value)) {
                applyPage(value);
              }
            }}
          />
          页
        </label>
        <button
          type="button"
          className={styles.pageStep}
          aria-label="下一页"
          disabled={reading.currentPage >= reading.totalPages}
          onClick={() => applyPage(reading.currentPage + 1)}
        >
          +
        </button>
      </form>
    </div>
  );
}

function ReadingNotesPanel({
  goal,
  reading,
  onSaveGoal,
}: {
  goal: LearningGoal;
  reading: ReadingState;
  onSaveGoal: (goal: LearningGoal) => void;
}) {
  const [noteDraft, setNoteDraft] = useState('');
  const [notePage, setNotePage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ReadingNote | null>(null);
  const notes = getRecentReadingNotes(reading.notes, 5);

  useEffect(() => {
    setNoteDraft('');
    setNotePage('');
    setDeleteTarget(null);
  }, [goal.id]);

  const submitNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (noteDraft.trim().length === 0) {
      return;
    }
    const parsedPage = notePage.trim() === '' ? undefined : Number(notePage);
    const next = addReadingNote(
      goal,
      noteDraft,
      parsedPage !== undefined && Number.isFinite(parsedPage) ? parsedPage : null,
    );
    if (next !== goal) {
      onSaveGoal(next);
      setNoteDraft('');
      setNotePage('');
    }
  };

  return (
    <div className={styles.readingMargin}>
      <div className={styles.sectionHead}>
        <h3 className={styles.sectionTitle}>阅读感悟</h3>
        <span className={styles.sectionHint}>最近 5 条</span>
      </div>
      <form className={styles.readingForm} onSubmit={submitNote}>
        <textarea
          className={styles.readingTextarea}
          value={noteDraft}
          maxLength={LEARNING_READING_NOTE_MAX_LENGTH}
          placeholder="读到触动的地方，记一句"
          aria-label="阅读感悟"
          onChange={(event) => setNoteDraft(event.target.value)}
        />
        <div className={styles.readingFormRow}>
          <label className={styles.pageNoteLabel}>
            页码
            <input
              type="number"
              min={0}
              max={reading.totalPages}
              value={notePage}
              placeholder="可选"
              onChange={(event) => setNotePage(event.target.value)}
            />
          </label>
          <span className={styles.charCount}>
            {noteDraft.length}/{LEARNING_READING_NOTE_MAX_LENGTH}
          </span>
          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={noteDraft.trim().length === 0}
          >
            记下
          </button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p className={styles.softEmpty}>读到触动的地方，记一句。</p>
      ) : (
        <ul className={styles.readingNoteList}>
          {notes.map((note) => (
            <li key={note.id} className={styles.readingNote}>
              <div className={styles.readingNoteHead}>
                <span>
                  {notePageLabel(note.page)} · {formatNoteDate(note.createdAt)}
                </span>
                <button
                  type="button"
                  className={styles.noteDelete}
                  onClick={() => setDeleteTarget(note)}
                >
                  删除
                </button>
              </div>
              <p>{note.text}</p>
            </li>
          ))}
        </ul>
      )}
      {deleteTarget ? (
        <ConfirmDialog
          title="删除这条感悟？"
          message={`「${deleteTarget.text.slice(0, 60)}${
            deleteTarget.text.length > 60 ? '…' : ''
          }」会被永久移除。`}
          confirmLabel="删除"
          danger
          onConfirm={() => {
            onSaveGoal(deleteReadingNote(goal, deleteTarget.id));
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </div>
  );
}

export default function ReadingDashboard({
  goal,
  onSaveGoal,
  onEdit,
  onDelete,
}: ReadingDashboardProps) {
  const reading = goal.reading;
  const progress = getReadingProgress(goal);
  const stageProgress = getStageProgress(goal);

  return (
    <article
      className={`${styles.dashboardShell} ${styles.readingDashboard}`}
      aria-label={`任务 ${goal.title}`}
    >
      <DashboardHeader goal={goal} eyebrow="阅读 · 书页" onEdit={onEdit} onDelete={onDelete} />

      {!reading || !progress ? (
        <section className={styles.viewEmpty}>
          <span className={styles.emptyGlyph} aria-hidden="true">
            📖
          </span>
          <h3>这本书还没有页数</h3>
          <p>先补上书名和阅读目标，页数进度会显示在这里。</p>
          <button type="button" className={styles.primaryBtn} onClick={onEdit}>
            编辑任务
          </button>
        </section>
      ) : (
        <>
          <section className={styles.readingBook} aria-label="阅读进度">
            <ReadingPagePlate
              goal={goal}
              reading={reading}
              progress={progress}
              onSaveGoal={onSaveGoal}
            />
            <ReadingNotesPanel goal={goal} reading={reading} onSaveGoal={onSaveGoal} />
          </section>

          <LearningPulse goal={goal} />

          <section className={styles.readingChapters} aria-label="章节目录">
            <div className={styles.sectionHead}>
              <div>
                <h3 className={styles.sectionTitle}>章节目录</h3>
                <p className={styles.sectionHint}>页码进度独立，章节条目用来拆读</p>
              </div>
              <span className={styles.chapterTotal}>{goal.stages.length} 章</span>
            </div>
            {goal.stages.length === 0 ? (
              <p className={styles.softEmpty}>还没有章节，展开下方“编辑章节”添加。</p>
            ) : (
              <ul className={styles.chapterList}>
                {goal.stages.map((stage, index) => {
                  const entry = stageProgress[index];
                  return (
                    <li key={stage.id} className={styles.chapterRow}>
                      <span className={styles.chapterIndex}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className={styles.chapterTitle}>{stage.title}</span>
                      <span className={styles.chapterMeta}>
                        {entry.done}/{entry.total}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <details className={styles.manageDetails}>
              <summary>编辑章节</summary>
              <LearningStages goal={goal} onSaveGoal={onSaveGoal} />
            </details>
          </section>
        </>
      )}
    </article>
  );
}