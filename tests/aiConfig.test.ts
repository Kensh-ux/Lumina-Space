import { describe, expect, it } from 'vitest';
import {
  AI_CONFIG_KEY,
  AI_PRESETS,
  clearAiConfig,
  createEmptyAiConfig,
  findPreset,
  loadAiConfig,
  normalizeAiConfig,
  resolveChatEndpoint,
  saveAiConfig,
} from '../src/features/learning/aiConfig';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('AI config', () => {
  it('normalizes HTTP URLs, model names and trailing slashes', () => {
    expect(
      normalizeAiConfig({
        baseUrl: '  https://api.deepseek.com/v1///  ',
        model: '  deepseek-chat  ',
        apiKey: '  sk-test  ',
      }),
    ).toEqual({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      apiKey: 'sk-test',
    });
  });

  it('rejects invalid URLs and empty models', () => {
    expect(normalizeAiConfig(null)).toBeNull();
    expect(normalizeAiConfig({ baseUrl: 'ftp://example.com', model: 'x' })).toBeNull();
    expect(normalizeAiConfig({ baseUrl: 'https://example.com', model: '   ' })).toBeNull();
    expect(normalizeAiConfig({ baseUrl: 'not a url', model: 'x' })).toBeNull();
  });

  it('builds the chat completions endpoint exactly once', () => {
    expect(resolveChatEndpoint('https://api.deepseek.com/v1')).toBe(
      'https://api.deepseek.com/v1/chat/completions',
    );
    expect(resolveChatEndpoint('https://api.deepseek.com/v1/chat/completions')).toBe(
      'https://api.deepseek.com/v1/chat/completions',
    );
    expect(resolveChatEndpoint(' https://api.example.com/v1/ ')).toBe(
      'https://api.example.com/v1/chat/completions',
    );
  });

  it('finds a preset by exact endpoint and model', () => {
    const preset = AI_PRESETS[0];
    expect(findPreset(`${preset.baseUrl}/`, preset.model)?.id).toBe(preset.id);
    expect(findPreset(preset.baseUrl, 'other-model')).toBeNull();
  });

  it('saves, loads and clears config without exporting the key', () => {
    const storage = memoryStorage();
    const config = { baseUrl: 'https://api.example.com/v1', model: 'model', apiKey: 'secret' };
    expect(saveAiConfig(config, storage)).toBe(true);
    expect(storage.getItem(AI_CONFIG_KEY)).toContain('secret');
    expect(loadAiConfig(storage)).toEqual(config);
    clearAiConfig(storage);
    expect(loadAiConfig(storage)).toEqual(createEmptyAiConfig());
  });

  it('returns empty config for missing or broken storage values', () => {
    const storage = memoryStorage();
    expect(loadAiConfig(storage)).toEqual(createEmptyAiConfig());
    storage.setItem(AI_CONFIG_KEY, '{broken');
    expect(loadAiConfig(storage)).toEqual(createEmptyAiConfig());
    expect(loadAiConfig(null)).toEqual(createEmptyAiConfig());
  });

  it('does not save an invalid config', () => {
    const storage = memoryStorage();
    expect(saveAiConfig({ baseUrl: '', model: '', apiKey: '' }, storage)).toBe(false);
    expect(storage.length).toBe(0);
  });
});