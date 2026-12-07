import type { CustomBackgrounds, FocusSession, LearningGoal, MoodId, Task } from '../lib/types';
import type { ExportResult } from '../lib/data';
import type { TaskDraft, TaskPatch } from '../features/tasks/task';
import SettingsPanel from '../features/settings/SettingsPanel';
import LearningPanel from '../features/learning/LearningPanel';
import AiSidebarPanel from '../features/ai/AiSidebarPanel';
import { useAudio } from '../lib/AudioProvider';
import SidebarResizeHandle from './SidebarResizeHandle';
import { FocusPanel, JournalPanel, PlannerPanel, TodayPanel } from './SidebarPanels';
import {
  useSidebarPanels,
  type SidebarPanelId,
  type SidebarPanelRequest,
} from './useSidebarPanels';
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH, type SidebarLayout } from './useSidebar';
import SidebarNav, { getModuleLabel } from './SidebarNav';
import styles from './Sidebar.module.css';

export type { SidebarPanelId } from './useSidebarPanels';

interface SidebarProps {
  layout: SidebarLayout;
  mood: MoodId;
  tasks: readonly Task[];
  focusSessions: readonly FocusSession[];
  setMood: (mood: MoodId) => void;
  onCreateTask: (draft: TaskDraft) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateTask: (id: string, patch: TaskPatch) => void;
  onRecordFocusSession: (durationSec: number) => void;
  onClearFocusSessions: () => void;
  customBackgrounds: CustomBackgrounds;
  onSetCustomBackground: (mood: MoodId, dataUrl: string) => void;
  onClearCustomBackground: (mood: MoodId) => void;
  onExportData: () => ExportResult;
  onClearData: () => void;
  storageError: boolean;
  learningGoals: readonly LearningGoal[];
  selectedLearningGoalId: string | null;
  onSelectLearningGoal: (id: string) => void;
  onCreateLearningGoal: () => void;
  onDeleteLearningGoal: (id: string) => void;
  onPanelChange?: (panel: SidebarPanelId) => void;
  initialPanel?: SidebarPanelId | null;
  panelRequest?: SidebarPanelRequest | null;
}
export default function Sidebar({
  layout,
  mood,
  tasks,
  focusSessions,
  setMood,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onUpdateTask,
  onRecordFocusSession,
  onClearFocusSessions,
  customBackgrounds,
  onSetCustomBackground,
  onClearCustomBackground,
  onExportData,
  onClearData,
  storageError,
  learningGoals,
  selectedLearningGoalId,
  onSelectLearningGoal,
  onCreateLearningGoal,
  onDeleteLearningGoal,
  onPanelChange,
  initialPanel = null,
  panelRequest = null,
}: SidebarProps) {
  const { activePanel, sheetOpen, isMobile, sheetCloseRef, navRefs, setSheetOpen, handleSelect } =
    useSidebarPanels(initialPanel, layout, onPanelChange, panelRequest);
  const activeLabel = getModuleLabel(activePanel);
  const { playHover, playOpen, playClose } = useAudio();
  return (
    <aside
      className={styles.sidebar}
      data-expanded={!isMobile && layout.expanded}
      data-mobile={isMobile}
      data-sheet-open={sheetOpen}
      data-dragging={layout.dragging}
      aria-label="侧栏"
    >
      <header className={styles.sidebarHeader}>
        <p className={styles.brand}>Lumina-Space</p>
        <button
          type="button"
          className={styles.toggleButton}
          aria-label={layout.expanded ? '收起侧栏' : '展开侧栏'}
          aria-expanded={layout.expanded}
          onPointerEnter={playHover}
          onClick={() => {
            if (layout.expanded) {
              playClose();
            } else {
              playOpen();
            }
            layout.toggle();
          }}
        >
          <span aria-hidden="true">{layout.expanded ? '«' : '☰'}</span>
        </button>
      </header>
      <SidebarNav activePanel={activePanel} navRefs={navRefs} onSelect={handleSelect} />
      <div className={styles.panelContent}>
        <div className={styles.sheetHeader}>
          <span className={styles.sheetTitle}>{activeLabel}</span>
          <button
            ref={sheetCloseRef}
            type="button"
            className={styles.sheetClose}
            aria-label="关闭侧栏面板"
            onClick={() => {
              playClose();
              setSheetOpen(false);
            }}
          >
            ×
          </button>
        </div>
        {activePanel === 'today' ? (
          <TodayPanel
            tasks={tasks}
            onCreateTask={onCreateTask}
            onToggleTask={onToggleTask}
            onDeleteTask={onDeleteTask}
            onUpdateTask={onUpdateTask}
          />
        ) : null}
        {activePanel === 'planner' ? <PlannerPanel /> : null}
        {activePanel === 'learning' ? (
          <LearningPanel
            goals={learningGoals}
            selectedGoalId={selectedLearningGoalId}
            onSelectGoal={(id) => {
              onSelectLearningGoal(id);
              if (isMobile) {
                playClose();
                setSheetOpen(false);
              }
            }}
            onCreateGoal={() => {
              if (isMobile) {
                playClose();
                setSheetOpen(false);
              }
              onCreateLearningGoal();
            }}
            onDeleteGoal={onDeleteLearningGoal}
          />
        ) : null}
        {activePanel === 'ai' ? <AiSidebarPanel /> : null}
        {activePanel === 'journal' ? <JournalPanel /> : null}
        {activePanel === 'focus' ? (
          <FocusPanel sessions={focusSessions} onComplete={onRecordFocusSession} onClearSessions={onClearFocusSessions} />
        ) : null}
        {activePanel === 'settings' ? (
          <>
            <SettingsPanel
              mood={mood}
              onChangeMood={setMood}
              storageError={storageError}
              counts={{
                tasks: tasks.length,
                focusSessions: focusSessions.length,
              }}
              customBackgrounds={customBackgrounds}
              onSetCustomBackground={onSetCustomBackground}
              onClearCustomBackground={onClearCustomBackground}
              onExportData={onExportData}
              onClearData={onClearData}
            />
            <section className={styles.widthControl}>
              <h3 className={styles.widthTitle}>侧栏宽度</h3>
              <p className={styles.widthNote}>拖动右侧边缘调整，或双击边缘复位。</p>
              <button type="button" className={styles.widthReset} onClick={layout.resetWidth}>
                重置侧栏宽度（300px）
              </button>
            </section>
          </>
        ) : null}
      </div>
      {!isMobile && layout.expanded ? (
        <SidebarResizeHandle
          width={layout.width}
          minWidth={SIDEBAR_MIN_WIDTH}
          maxWidth={SIDEBAR_MAX_WIDTH}
          onWidthChange={layout.setWidth}
          onDraggingChange={layout.setDragging}
          onReset={layout.resetWidth}
        />
      ) : null}
    </aside>
  );
}
