import { useState } from 'react';
import { useAudio } from '../../lib/AudioProvider';
import type { LearningGoal } from '../../lib/types';
import {
  clearAiConfig,
  createEmptyAiConfig,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
} from './aiConfig';
import AiChatPanel from './AiChatPanel';
import AiConfigForm from './AiConfigForm';
import AiFrameworkPanel from './AiFrameworkPanel';
import styles from './AiAssistant.module.css';

interface AiAssistantProps {
  goal: LearningGoal;
  onSaveGoal: (goal: LearningGoal) => void;
  onClose: () => void;
}

type AssistantTab = 'framework' | 'assistant';

export default function AiAssistant({ goal, onSaveGoal, onClose }: AiAssistantProps) {
  const [config, setConfig] = useState<AiConfig>(() => loadAiConfig());
  const [editingConfig, setEditingConfig] = useState(() => {
    const stored = loadAiConfig();
    return stored.baseUrl.length === 0 || stored.model.length === 0;
  });
  const [tab, setTab] = useState<AssistantTab>('framework');
  const [configError, setConfigError] = useState('');
  const { playClick } = useAudio();
  const configured = config.baseUrl.length > 0 && config.model.length > 0;

  const handleSaveConfig = (next: AiConfig) => {
    if (!saveAiConfig(next)) {
      setConfigError('保存失败，可能是浏览器禁用了本地存储。');
      return;
    }
    setConfig(next);
    setEditingConfig(false);
    setConfigError('');
    playClick();
  };

  const handleClearConfig = () => {
    clearAiConfig();
    setConfig(createEmptyAiConfig());
    setEditingConfig(true);
    setConfigError('');
  };

  return (
    <aside className={styles.panel} aria-label="AI 学习助手">
      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>AI 学习助手</p>
          <h2 className={styles.title}>把目标拆成下一步</h2>
          <p className={styles.goalName}>{goal.title}</p>
        </div>
        <div className={styles.headerActions}>
          {!editingConfig && configured ? (
            <button
              type="button"
              className={styles.iconButton}
              title="接口设置"
              aria-label="接口设置"
              onClick={() => setEditingConfig(true)}
            >
              ⚙
            </button>
          ) : null}
          <button
            type="button"
            className={styles.iconButton}
            title="收起助手"
            aria-label="收起助手"
            onClick={() => {
              playClick();
              onClose();
            }}
          >
            ×
          </button>
        </div>
      </header>

      {configError ? (
        <p className={styles.error} role="alert">
          {configError}
        </p>
      ) : null}

      {editingConfig ? (
        <AiConfigForm
          initial={config}
          canCancel={configured}
          onSave={handleSaveConfig}
          onCancel={() => setEditingConfig(false)}
        />
      ) : !configured ? (
        <div className={styles.configEmpty}>
          <span aria-hidden="true">✦</span>
          <p>还没有接入 AI。</p>
          <p>先填写接口地址、模型和密钥，助手才能生成框架或回答问题。</p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => setEditingConfig(true)}
          >
            填写接口配置
          </button>
        </div>
      ) : (
        <>
          <div className={styles.toolbar}>
            <div className={styles.tabs} role="tablist" aria-label="助手模式">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'framework'}
                className={styles.tab}
                data-active={tab === 'framework'}
                onClick={() => setTab('framework')}
              >
                学习框架
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'assistant'}
                className={styles.tab}
                data-active={tab === 'assistant'}
                onClick={() => setTab('assistant')}
              >
                对话
              </button>
            </div>
            <span className={styles.modelTag}>{config.model}</span>
          </div>

          {tab === 'framework' ? (
            <AiFrameworkPanel goal={goal} config={config} onSaveGoal={onSaveGoal} />
          ) : (
            <AiChatPanel goal={goal} config={config} />
          )}

          <button type="button" className={styles.configClear} onClick={handleClearConfig}>
            清除接口配置
          </button>
        </>
      )}
    </aside>
  );
}