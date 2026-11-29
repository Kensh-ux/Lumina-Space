import type { LearningGoal } from '../../lib/types';
import {
  getReviewLearningItems,
  getStageProgress,
  markLearningItemReviewed,
} from './learning';
import LearningStages from './LearningStages';
import styles from './Dashboard.module.css';

interface ExamSubjectViewProps {
  goal: LearningGoal;
  stageId: string;
  onBack: () => void;
  onSaveGoal: (goal: LearningGoal) => void;
}

function formatDoneDate(value: string | null): string {
  return value ? value.slice(0, 10).replaceAll('-', '.') : '—';
}

export default function ExamSubjectView({
  goal,
  stageId,
  onBack,
  onSaveGoal,
}: ExamSubjectViewProps) {
  const stage = goal.stages.find((entry) => entry.id === stageId);
  if (!stage) {
    return null;
  }
  const progress = getStageProgress(goal).find((entry) => entry.stageId === stageId);
  const done = progress?.done ?? 0;
  const total = progress?.total ?? 0;
  const percent = progress?.percent ?? 0;
  const reviewItems = getReviewLearningItems(
    { ...goal, stages: [stage] },
    Number.MAX_SAFE_INTEGER,
  );

  return (
    <article className={styles.dashboardShell} aria-label={`科目 ${stage.title}`}>
      <button type="button" className={styles.backButton} onClick={onBack}>
        ← 全部科目
      </button>

      <header className={styles.subjectHero}>
        <div className={styles.subjectHeroCopy}>
          <p className={styles.dashEyebrow}>科目 · {goal.title}</p>
          <h2 className={styles.subjectHeroTitle}>{stage.title}</h2>
          <div className={styles.subjectHeroMeta}>
            <span>
              {done}/{total} 完成 · {percent}%
            </span>
            <span>待学 {Math.max(0, total - done)}</span>
            <span>待复习 {reviewItems.length}</span>
          </div>
        </div>
        <span className={styles.subjectPercent}>{percent}%</span>
      </header>

      <section className={styles.subjectContent} aria-label="科目内容">
        <LearningStages
          goal={goal}
          onSaveGoal={onSaveGoal}
          stageId={stageId}
          stageLabel="科目内容"
        />
      </section>

      <section className={styles.examSection} aria-label="本科目待复习">
        <div className={styles.sectionHead}>
          <div>
            <h3 className={styles.sectionTitle}>本科目待复习</h3>
            <p className={styles.sectionHint}>完成满 7 天后回到这里</p>
          </div>
        </div>
        {reviewItems.length === 0 ? (
          <p className={styles.softEmpty}>这个科目暂时没有待复习条目。</p>
        ) : (
          <ul className={styles.reviewList}>
            {reviewItems.map(({ item }) => (
              <li key={item.id} className={styles.reviewRow}>
                <span className={styles.reviewStage}>待复习</span>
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
    </article>
  );
}