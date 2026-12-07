import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  AI_PRESETS,
  findPreset,
  normalizeAiConfig,
  type AiConfig,
} from './aiConfig';
import styles from './Ai.module.css';

interface AiConfigFormProps {
  initial: AiConfig;
  canCancel: boolean;
  onSave: (config: AiConfig) => boolean;
  onCancel: () => void;
}

export default function AiConfigForm({
  initial,
  canCancel,
  onSave,
  onCancel,
}: AiConfigFormProps) {
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [model, setModel] = useState(initial.model);
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState('');
  const activePreset = findPreset(baseUrl, model);

  const choosePreset = (presetId: string) => {
    const preset = AI_PRESETS.find((item) => item.id === presetId);
    if (!preset) {
      return;
    }
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setError('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeAiConfig({ baseUrl, model, apiKey });
    if (!normalized) {
      setError('请填写以 http:// 或 https:// 开头的接口地址，并填写模型名称。');
      return;
    }
    if (!onSave(normalized)) {
      setError('保存失败，可能是浏览器禁用了本地存储。');
      return;
    }
    setError('');
  };

  return (
    <form className={styles.configForm} onSubmit={handleSubmit}>
      <div className={styles.configIntro}>
        <p className={styles.configTitle}>接入你的 AI</p>
        <p className={styles.configHint}>
          支持 OpenAI 兼容的 <code>/chat/completions</code>。地址和模型由你决定，请求直接从浏览器发出。
        </p>
      </div>

      <div className={styles.presetRow} role="group" aria-label="服务商预设">
        {AI_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={styles.presetButton}
            data-active={activePreset?.id === preset.id}
            onClick={() => choosePreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <label className={styles.field}>
        <span className={styles.label}>接口地址</span>
        <input
          className={styles.input}
          value={baseUrl}
          placeholder="https://api.deepseek.com/v1"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setBaseUrl(event.target.value);
            setError('');
          }}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>模型</span>
        <input
          className={styles.input}
          value={model}
          placeholder="deepseek-chat"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setModel(event.target.value);
            setError('');
          }}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>API Key</span>
        <div className={styles.keyRow}>
          <input
            className={styles.input}
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            placeholder="sk-..."
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setApiKey(event.target.value)}
          />
          <button
            type="button"
            className={styles.keyToggle}
            onClick={() => setShowKey((visible) => !visible)}
          >
            {showKey ? '隐藏' : '显示'}
          </button>
        </div>
      </label>

      <p className={styles.warning}>
        密钥只保存在这台设备的 localStorage 中，不会随导出或同步上传。公共电脑上请不要保存。
      </p>
      <p className={styles.configHint}>
        如果要发图片，模型需要支持视觉输入（例如 gpt-4o-mini、glm-4v）。如果请求失败，先确认服务商允许浏览器跨域调用。
      </p>

      {error ? (
        <p className={styles.formError} role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.formActions}>
        {canCancel ? (
          <button type="button" className={styles.secondaryButton} onClick={onCancel}>
            取消
          </button>
        ) : null}
        <button type="submit" className={styles.primaryButton}>
          保存配置
        </button>
      </div>
    </form>
  );
}
