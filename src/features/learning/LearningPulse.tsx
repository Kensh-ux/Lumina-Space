import type { LearningGoal } from '../../lib/types';
import { getLearningPulse } from './learning';
import styles from './Dashboard.module.css';

export default function LearningPulse({ goal }: { goal: LearningGoal }) {
  const pulse = getLearningPulse(goal);
  const hasActivity = pulse.activeDays > 0;

  return (
    <section className={styles.pulseCard} aria-label="学习脉冲">
      <div className={styles.pulseIntro}>
        <div className={styles.pulseHead}>
          <h3 className={styles.sectionTitle}>学习脉冲</h3>
          <span className={styles.pulseRangeLabel}>近 8 周</span>
        </div>
        <div className={styles.pulseStats}>
          <div className={styles.pulseStat}>
            <strong>{pulse.streak}</strong>
            <span>连续天数</span>
          </div>
          <div className={styles.pulseStat}>
            <strong>{pulse.weekTotal}</strong>
            <span>近 7 天完成</span>
          </div>
          <div className={styles.pulseStat}>
            <strong>{pulse.activeDays}</strong>
            <span>活跃天数</span>
          </div>
        </div>
        <p className={styles.pulseCaption}>
          {hasActivity
            ? `最忙的一天完成 ${pulse.maxCount} 项，每个小格代表一天。`
            : '完成第一个小任务，第一格就会亮起来。'}
        </p>
      </div>
      <div className={styles.pulseHeat}>
        <div
          className={styles.pulseGrid}
          role="img"
          aria-label={`近 8 周有 ${pulse.activeDays} 天完成过小任务`}
        >
          {pulse.days.map((day) => (
            <span
              key={day.date}
              className={styles.pulseCell}
              data-level={day.level}
              title={`${day.date} · ${day.count} 项`}
            />
          ))}
        </div>
        <div className={styles.pulseAxis} aria-hidden="true">
          <span>8 周前</span>
          <span>今天</span>
        </div>
        <div className={styles.pulseLegend} aria-hidden="true">
          <span>少</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span
              key={level}
              className={`${styles.pulseCell} ${styles.pulseLegendCell}`}
              data-level={level}
            />
          ))}
          <span>多</span>
        </div>
      </div>
    </section>
  );
}
