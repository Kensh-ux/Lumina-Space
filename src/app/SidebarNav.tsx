import type { RefObject } from 'react';
import { useAudio } from '../lib/AudioProvider';
import type { SidebarPanelId } from './useSidebarPanels';
import styles from './Sidebar.module.css';

export interface ModuleMeta {
  id: SidebarPanelId;
  label: string;
  icon: string;
}

export const MODULES: readonly ModuleMeta[] = [
  { id: 'today', label: '今日', icon: '📋' },
  { id: 'planner', label: '规划师', icon: '🗓️' },
  { id: 'learning', label: '任务', icon: '🎯' },
  { id: 'ai', label: 'AI 助手', icon: '✦' },
  { id: 'journal', label: '情绪记录', icon: '📖' },
  { id: 'focus', label: '专注', icon: '⏳' },
  { id: 'settings', label: '设置', icon: '⚙️' },
];

export function getModuleLabel(panel: SidebarPanelId): string {
  return MODULES.find((module) => module.id === panel)?.label ?? '今日';
}

interface SidebarNavProps {
  activePanel: SidebarPanelId;
  navRefs: RefObject<Record<SidebarPanelId, HTMLButtonElement | null>>;
  onSelect: (panel: SidebarPanelId) => void;
}

export default function SidebarNav({ activePanel, navRefs, onSelect }: SidebarNavProps) {
  const { playHover, playClick, playOpen } = useAudio();

  return (
    <nav className={styles.moduleNav} aria-label="侧栏模块">
      {MODULES.map((module) => (
        <button
          key={module.id}
          ref={(element) => {
            navRefs.current[module.id] = element;
          }}
          type="button"
          className={styles.moduleButton}
          aria-current={activePanel === module.id ? 'page' : undefined}
          aria-label={module.label}
          title={module.label}
          onPointerEnter={playHover}
          onClick={() => {
            if (module.id !== activePanel) {
              playOpen();
            } else {
              playClick();
            }
            onSelect(module.id);
          }}
        >
          <span className={styles.moduleIcon} aria-hidden="true">
            {module.icon}
          </span>
          <span className={styles.moduleLabel}>{module.label}</span>
        </button>
      ))}
    </nav>
  );
}