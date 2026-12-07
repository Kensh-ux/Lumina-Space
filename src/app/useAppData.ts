import { useCallback, useEffect, useState } from 'react';
import {
  LEARNING_GOAL_LIMIT,
  MOOD_NOTE_LIMIT,
  type AppDataV1,
  type CustomBackgrounds,
  type LearningGoal,
} from '../lib/types';
import type { FocusSession, MoodId, MoodNote, Task } from '../lib/types';
import { clearData, createDefaultData, loadData, saveData } from '../lib/storage';
import {
  addFocusSession,
  appendMoodLog,
  exportData as buildExportData,
  type ExportResult,
} from '../lib/data';
import {
  clearCompleted as clearCompletedFromTasks,
  createTaskWithDetails,
  deleteTask as deleteTaskFromTasks,
  toggleTask as toggleTaskInTasks,
  updateTask as updateTaskInTasks,
  type TaskDraft,
  type TaskPatch,
} from '../features/tasks/task';
import { isMoodId } from '../features/mood/mood';
import {
  createMoodNote as buildMoodNote,
  deleteMoodNote as deleteMoodNoteFromNotes,
  updateMoodNote as updateMoodNoteInNotes,
  type MoodNoteInput,
} from '../features/journal/journal';
import { clearAiConfig } from '../features/ai/aiConfig';
import { clearChatSessions } from '../features/ai/sessions';

export interface UseAppDataResult {
  mood: MoodId;
  tasks: Task[];
  focusSessions: FocusSession[];
  moodNotes: MoodNote[];
  customBackgrounds: CustomBackgrounds;
  learningGoals: LearningGoal[];
  setMood: (next: MoodId) => void;
  createTask: (draft: TaskDraft) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  updateTask: (id: string, patch: TaskPatch) => void;
  clearCompletedTasks: () => void;
  recordFocusSession: (durationSec: number) => void;
  clearFocusSessions: () => void;
  setCustomBackground: (mood: MoodId, dataUrl: string) => void;
  clearCustomBackground: (mood: MoodId) => void;
  createMoodNote: (input: MoodNoteInput) => MoodNote | null;
  updateMoodNote: (id: string, input: MoodNoteInput) => void;
  deleteMoodNote: (id: string) => void;
  saveLearningGoal: (goal: LearningGoal) => void;
  deleteLearningGoal: (id: string) => void;
  exportData: () => ExportResult;
  clearAppData: () => void;
  storageError: boolean;
}

// 仅开发/截图使用：?theme=positive 只改显示的主题，不写入存储，生产构建不生效。
function readPreviewMood(): MoodId | null {
  if (!import.meta.env.DEV) {
    return null;
  }
  const value = new URLSearchParams(window.location.search).get('theme');
  return isMoodId(value) ? value : null;
}

export function useAppData(): UseAppDataResult {
  const [data, setData] = useState<AppDataV1>(() => loadData());
  const [preview, setPreview] = useState<MoodId | null>(readPreviewMood);
  const [storageError, setStorageError] = useState(false);

  const mood = preview ?? data.mood.current;

  useEffect(() => {
    document.documentElement.dataset.theme = mood;
  }, [mood]);

  useEffect(() => {
    if (preview) {
      return;
    }
    setStorageError(!saveData(data));
  }, [data, preview]);

  const setMood = useCallback((next: MoodId) => {
    setPreview(null);
    setData((prev) => {
      const changed = prev.mood.current !== next;
      return {
        ...prev,
        mood: {
          current: next,
          updatedAt: new Date().toISOString(),
        },
        moodLog: changed ? appendMoodLog(prev.moodLog ?? [], next) : prev.moodLog,
      };
    });
  }, []);

  const createTask = useCallback((draft: TaskDraft) => {
    setData((prev) => {
      const task = createTaskWithDetails(draft);
      return task ? { ...prev, tasks: [...prev.tasks, task] } : prev;
    });
  }, []);

  const toggleTask = useCallback((id: string) => {
    setData((prev) => ({ ...prev, tasks: toggleTaskInTasks(prev.tasks, id) }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({ ...prev, tasks: deleteTaskFromTasks(prev.tasks, id) }));
  }, []);

  const updateTask = useCallback((id: string, patch: TaskPatch) => {
    setData((prev) => ({ ...prev, tasks: updateTaskInTasks(prev.tasks, id, patch) }));
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setData((prev) => ({ ...prev, tasks: clearCompletedFromTasks(prev.tasks) }));
  }, []);

  const recordFocusSession = useCallback((durationSec: number) => {
    setData((prev) => ({
      ...prev,
      focusSessions: addFocusSession(prev.focusSessions ?? [], durationSec),
    }));
  }, []);

  const clearFocusSessions = useCallback(() => {
    setData((prev) => ({ ...prev, focusSessions: [] }));
  }, []);

  const setCustomBackground = useCallback((mood: MoodId, dataUrl: string) => {
    setData((prev) => ({ ...prev, customBackgrounds: { ...prev.customBackgrounds, [mood]: dataUrl } }));
  }, []);

  const clearCustomBackground = useCallback((mood: MoodId) => {
    setData((prev) => {
      const next = { ...(prev.customBackgrounds ?? {}) };
      delete next[mood];
      return { ...prev, customBackgrounds: next };
    });
  }, []);

  const createMoodNote = useCallback((input: MoodNoteInput) => {
    const note = buildMoodNote(input);
    if (!note) {
      return null;
    }
    setData((prev) => ({
      ...prev,
      moodNotes: [...(prev.moodNotes ?? []), note].slice(-MOOD_NOTE_LIMIT),
    }));
    return note;
  }, []);

  const updateMoodNote = useCallback((id: string, input: MoodNoteInput) => {
    setData((prev) => ({
      ...prev,
      moodNotes: updateMoodNoteInNotes(prev.moodNotes ?? [], id, input),
    }));
  }, []);

  const deleteMoodNote = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      moodNotes: deleteMoodNoteFromNotes(prev.moodNotes ?? [], id),
    }));
  }, []);

  const saveLearningGoal = useCallback((goal: LearningGoal) => {
    setData((prev) => {
      const goals = prev.learningGoals ?? [];
      const index = goals.findIndex((item) => item.id === goal.id);
      if (index === -1) {
        return {
          ...prev,
          learningGoals: [...goals, goal].slice(-LEARNING_GOAL_LIMIT),
        };
      }
      const next = [...goals];
      next[index] = goal;
      return { ...prev, learningGoals: next };
    });
  }, []);

  const deleteLearningGoal = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      learningGoals: (prev.learningGoals ?? []).filter((goal) => goal.id !== id),
    }));
  }, []);

  const exportData = useCallback(() => buildExportData(data), [data]);

  // 真正清掉 lumina:data / lumina:theme，再以默认数据重新起一份（不会把旧数据写回）。
  const clearAppData = useCallback(() => {
    clearData();
    clearAiConfig();
    clearChatSessions();
    setPreview(null);
    setData(createDefaultData());
  }, []);

  return {
    mood,
    tasks: data.tasks,
    focusSessions: data.focusSessions ?? [],
    moodNotes: data.moodNotes ?? [],
    customBackgrounds: data.customBackgrounds ?? {},
    learningGoals: data.learningGoals ?? [],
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
  };
}
