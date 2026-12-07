export const AI_CONFIG_KEY = 'lumina:ai-config';
export const AI_SESSIONS_KEY = 'lumina:ai-sessions';

export interface AiConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface AiPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
}

export const AI_PRESETS: readonly AiPreset[] = [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    id: 'zhipu',
    label: '智谱',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
  },
  {
    id: 'moonshot',
    label: 'Moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
  },
];

export function createEmptyAiConfig(): AiConfig {
  return { baseUrl: '', model: '', apiKey: '' };
}

export function resolveAiStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeAiConfig(value: unknown): AiConfig | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const config = value as Record<string, unknown>;
  if (typeof config.baseUrl !== 'string' || typeof config.model !== 'string') {
    return null;
  }
  const baseUrl = config.baseUrl.trim().replace(/\/+$/, '');
  const model = config.model.trim();
  if (!isHttpUrl(baseUrl) || model.length === 0) {
    return null;
  }
  return {
    baseUrl,
    model,
    apiKey: typeof config.apiKey === 'string' ? config.apiKey.trim() : '',
  };
}

export function loadAiConfig(storage?: Storage | null): AiConfig {
  const target = resolveAiStorage(storage);
  if (!target) {
    return createEmptyAiConfig();
  }
  try {
    const raw = target.getItem(AI_CONFIG_KEY);
    if (!raw) {
      return createEmptyAiConfig();
    }
    return normalizeAiConfig(JSON.parse(raw)) ?? createEmptyAiConfig();
  } catch {
    return createEmptyAiConfig();
  }
}

export function saveAiConfig(config: AiConfig, storage?: Storage | null): boolean {
  const target = resolveAiStorage(storage);
  const normalized = normalizeAiConfig(config);
  if (!target || !normalized) {
    return false;
  }
  try {
    target.setItem(AI_CONFIG_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function clearAiConfig(storage?: Storage | null): void {
  const target = resolveAiStorage(storage);
  if (!target) {
    return;
  }
  try {
    target.removeItem(AI_CONFIG_KEY);
  } catch {
    // 存储不可用时保持沉默，调用方不因此崩溃。
  }
}

export function resolveChatEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  return `${trimmed}/chat/completions`;
}

export function findPreset(baseUrl: string, model: string): AiPreset | null {
  return (
    AI_PRESETS.find(
      (preset) => preset.baseUrl === baseUrl.trim().replace(/\/+$/, '') && preset.model === model,
    ) ?? null
  );
}

export function isAiConfigured(config: AiConfig): boolean {
  return config.baseUrl.length > 0 && config.model.length > 0;
}
