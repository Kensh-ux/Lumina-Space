import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import MoodDial from '../features/mood/MoodDial';
import { useAudio } from '../lib/AudioProvider';
import Sidebar, { type SidebarPanelId } from './Sidebar';
import type { SidebarPanelRequest } from './useSidebarPanels';
import PlannerView from './PlannerView';
import JournalView from '../features/journal/JournalView';
import LearningView from '../features/learning/LearningView';
import AiView, { type AiContextSnapshot } from '../features/ai/AiView';
import type { AiLearningPlan } from '../features/ai/framework';
import { applyLearningPlan } from '../features/learning/learning';
import {
  buildLearningContext,
  describeContextSummary,
} from '../features/learning/aiContext';
import Stage from './Stage';
import TodayOrb from './TodayOrb';
import { useAppData } from './useAppData';
import { SIDEBAR_COLLAPSED_WIDTH, useSidebar } from './useSidebar';
import styles from './App.module.css';

// 仅开发/截图使用：?panel=today|focus|settings 打开对应侧栏模块。
function readDevParam(name: string): string | null {
  if (!import.meta.env.DEV) {
    return null;
  }
  return new URLSearchParams(window.location.search).get(name);
}

function readInitialPanel(): SidebarPanelId | null {
  const value = readDevParam('panel');
  return value === 'today' ||
    value === 'planner' ||
    value === 'learning' ||
    value === 'journal' ||
    value === 'focus' ||
    value === 'ai' ||
    value === 'settings'
    ? value
    : null;
}

// 仅开发/截图使用：?sidebar=collapsed 让侧栏默认收起。
function readInitialSidebarExpanded(): boolean {
  return readDevParam('sidebar') !== 'collapsed';
}

// 仅开发/截图使用：?dial=open 让情绪圆盘默认展开。
function readDialOpen(): boolean {
  return readDevParam('dial') === 'open';
}

function App() {
  const {
    mood,
    tasks,
    focusSessions,
    moodNotes,
    customBackgrounds,
    learningGoals,
    setMood,
    createTask,
    toggleTask,
    deleteTask,
    updateTask,
    clearCompletedTasks,
    recordFocusSession,
    clearFocusSessions,
    setCustomBackground,
    clearCustomBackground,
    createMoodNote,
    updateMoodNote,
    deleteMoodNote,
    saveLearningGoal,
    deleteLearningGoal,
    exportData,
    clearAppData,
    storageError,
  } = useAppData();
  const { syncMood } = useAudio();
  useEffect(() => {
    syncMood(mood);
  }, [mood, syncMood]);
  const sidebar = useSidebar(readInitialSidebarExpanded());
  const [initialPanel] = useState<SidebarPanelId | null>(readInitialPanel);
  const [activeView, setActiveView] = useState<SidebarPanelId>(initialPanel ?? 'today');
  const [dialOpen] = useState(readDialOpen);
  const [orbOpen, setOrbOpen] = useState(false);
  const [learningCreateRequest, setLearningCreateRequest] = useState(0);
  const [selectedLearningGoalId, setSelectedLearningGoalId] = useState<string | null>(
    () => learningGoals[0]?.id ?? null,
  );
  const [aiFocusGoalId, setAiFocusGoalId] = useState<string | null>(null);
  const [panelRequest, setPanelRequest] = useState<SidebarPanelRequest | null>(null);
  const sidebarWidth = sidebar.expanded ? sidebar.width : SIDEBAR_COLLAPSED_WIDTH;
  const plannerActive = activeView === 'planner';
  const journalActive = activeView === 'journal';
  const learningActive = activeView === 'learning';
  const aiActive = activeView === 'ai';
  const mainView = plannerActive
    ? 'planner'
    : journalActive
      ? 'journal'
      : learningActive
        ? 'learning'
        : aiActive
          ? 'ai'
          : 'scene';
  const requestPanel = (panel: SidebarPanelId) => {
    setPanelRequest({ panel, token: Date.now() + Math.random() });
  };
  const handlePanelChange = (panel: SidebarPanelId) => {
    setActiveView(panel);
    if (panel === 'ai') {
      setAiFocusGoalId(null);
    }
    if (panel === 'planner' || panel === 'journal' || panel === 'learning' || panel === 'ai') {
      setOrbOpen(false);
    }
  };
  const requestLearningCreate = () => {
    setActiveView('learning');
    requestPanel('learning');
    setOrbOpen(false);
    setLearningCreateRequest((value) => value + 1);
  };
  const openAiForGoal = (goalId: string) => {
    setAiFocusGoalId(goalId);
    setActiveView('ai');
    requestPanel('ai');
    setOrbOpen(false);
  };

  const buildAiContext = useCallback(
    (goalId: string | null): AiContextSnapshot => {
      const snapshot = buildLearningContext(
        { goals: learningGoals, tasks, focusSessions, mood },
        goalId,
      );
      return {
        text: snapshot.text,
        summary: describeContextSummary(snapshot.summary),
      };
    },
    [learningGoals, tasks, focusSessions, mood],
  );

  const applyAiPlan = useCallback(
    (goalId: string, plan: AiLearningPlan, mode: 'merge' | 'replace') => {
      const goal = learningGoals.find((item) => item.id === goalId);
      if (!goal) {
        return false;
      }
      saveLearningGoal(applyLearningPlan(goal, plan, mode));
      return true;
    },
    [learningGoals, saveLearningGoal],
  );

  useEffect(() => {
    setSelectedLearningGoalId((current) => {
      if (current && learningGoals.some((goal) => goal.id === current)) {
        return current;
      }
      return learningGoals[0]?.id ?? null;
    });
  }, [learningGoals]);

  return (
    <div
      className={styles.app}
      data-mood={mood}
      data-dragging={sidebar.dragging}
      data-orb-open={orbOpen}
      data-view={mainView}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as CSSProperties}
    >
      <Sidebar
        layout={sidebar}
        mood={mood}
        tasks={tasks}
        focusSessions={focusSessions}
        setMood={setMood}
        onCreateTask={createTask}
        onToggleTask={toggleTask}
        onDeleteTask={deleteTask}
        onUpdateTask={updateTask}
        onRecordFocusSession={recordFocusSession}
        onClearFocusSessions={clearFocusSessions}
        customBackgrounds={customBackgrounds}
        onSetCustomBackground={setCustomBackground}
        onClearCustomBackground={clearCustomBackground}
        onExportData={exportData}
        onClearData={clearAppData}
        storageError={storageError}
        learningGoals={learningGoals}
        selectedLearningGoalId={selectedLearningGoalId}
        onSelectLearningGoal={setSelectedLearningGoalId}
        onCreateLearningGoal={requestLearningCreate}
        onDeleteLearningGoal={deleteLearningGoal}
        onPanelChange={handlePanelChange}
        initialPanel={initialPanel}
        panelRequest={panelRequest}
      />

      <main className={styles.main}>
        {learningActive || aiActive ? null : (
          <header className={styles.topbar}>
            <p className={styles.wordmark}>Lumina-Space</p>
            <h1 className={styles.headline}>今天感觉怎么样？</h1>
          </header>
        )}

        {plannerActive ? (
          <PlannerView
            tasks={tasks}
            onToggleTask={toggleTask}
            onDeleteTask={deleteTask}
            onUpdateTask={updateTask}
            onCreateTask={createTask}
          />
        ) : journalActive ? (
          <JournalView
            notes={moodNotes}
            onCreateNote={createMoodNote}
            onUpdateNote={updateMoodNote}
            onDeleteNote={deleteMoodNote}
          />
        ) : learningActive ? (
          <LearningView
            goals={learningGoals}
            selectedGoalId={selectedLearningGoalId}
            createRequest={learningCreateRequest}
            onSelectGoal={setSelectedLearningGoalId}
            onSaveGoal={saveLearningGoal}
            onDeleteGoal={deleteLearningGoal}
            onOpenAi={openAiForGoal}
          />
        ) : aiActive ? (
          <AiView
            goals={learningGoals}
            initialGoalId={aiFocusGoalId}
            buildContext={buildAiContext}
            onApplyPlan={applyAiPlan}
            onCreateLearningTask={requestLearningCreate}
          />
        ) : (
          <>
            <Stage
              mood={mood}
              background={customBackgrounds[mood]}
              tasks={tasks}
              focusSessions={focusSessions}
              orbOpen={orbOpen}
            />

            <MoodDial current={mood} onChange={setMood} defaultOpen={dialOpen} />

            <TodayOrb
              tasks={tasks}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
              onUpdateTask={updateTask}
              onCreateTask={createTask}
              onClearCompletedTasks={clearCompletedTasks}
              onOpenChange={setOrbOpen}
            />
          </>
        )}
      </main>

      {storageError ? (
        <p className={styles.status} role="status">
          本地存储不可用，本次改动不会被记住。
        </p>
      ) : null}
    </div>
  );
}

export default App;
