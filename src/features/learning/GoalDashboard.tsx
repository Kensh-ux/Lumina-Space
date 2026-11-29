import type { LearningGoal, LearningGoalKind } from '../../lib/types';
import CourseDashboard from './CourseDashboard';
import ExamDashboard from './ExamDashboard';
import GenericDashboard from './GenericDashboard';
import ReadingDashboard from './ReadingDashboard';
import SkillDashboard from './SkillDashboard';
import SprintDashboard from './SprintDashboard';

interface GoalDashboardProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onEdit: () => void;
  onDelete: () => void;
}

export type DashboardView = 'exam' | 'skill' | 'reading' | 'sprint' | 'course' | 'generic';

export function resolveDashboardView(kind: LearningGoalKind | string): DashboardView {
  switch (kind) {
    case 'exam':
    case 'skill':
    case 'reading':
    case 'sprint':
    case 'course':
      return kind;
    default:
      return 'generic';
  }
}

export default function GoalDashboard(props: GoalDashboardProps) {
  switch (resolveDashboardView(props.goal.kind)) {
    case 'exam':
      return <ExamDashboard {...props} />;
    case 'skill':
      return <SkillDashboard {...props} />;
    case 'reading':
      return <ReadingDashboard {...props} />;
    case 'sprint':
      return <SprintDashboard {...props} />;
    case 'course':
      return <CourseDashboard {...props} />;
    default:
      return <GenericDashboard {...props} />;
  }
}