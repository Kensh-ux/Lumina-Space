import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AiRequestError,
  chatComplete,
  describeAiError,
} from '../src/features/ai/aiClient';
import { MAX_CHAT_MESSAGE, buildChatMessages } from '../src/features/ai/chat';
import {
  buildFrameworkMessages,
  generateLearningPlan,
  parseLearningPlan,
} from '../src/features/ai/framework';
import type { AiConfig } from '../src/features/ai/aiConfig';
import type { AiAttachment } from '../src/features/ai/sessions';
import { createLearningGoal } from '../src/features/learning/learning';
import type { LearningGoal } from '../src/lib/types';

const CONFIG: AiConfig = {
  baseUrl: 'https://api.example.com/v1',
  model: 'test-model',
  apiKey: 'sk-test',
};

const GOAL: LearningGoal = (() => {
  const goal = createLearningGoal(
    { title: '考研数学', description: '基础阶段', targetDate: '2026-12-20' },
    new Date('2026-11-29T08:00:00.000Z'),
  );
  if (!goal) {
    throw new Error('goal should be created');
  }
  return goal;
})();

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseLearningPlan', () => {
  it('accepts a fenced JSON response with surrounding text', () => {
    const plan = parseLearningPlan(
      '这是建议：\n```json\n{"summary":" 按章节 ", "stages":[{"title":" 高数 ","items":["极限"," 极限 ","导数"]},{"title":"线代","items":["矩阵"]}]}\n```\n完成。',
    );
    expect(plan.summary).toBe('按章节');
    expect(plan.stages).toEqual([
      { title: '高数', items: ['极限', '导数'] },
      { title: '线代', items: ['矩阵'] },
    ]);
  });

  it('drops duplicate and empty stages/items', () => {
    const plan = parseLearningPlan(
      JSON.stringify({
        summary: '',
        stages: [
          { title: '高数', items: ['A', 'a', ''] },
          { title: '高数', items: ['B'] },
          { title: '   ', items: ['C'] },
          { title: '线代', items: [] },
        ],
      }),
    );
    expect(plan.stages).toHaveLength(1);
    expect(plan.stages[0]).toEqual({ title: '高数', items: ['A'] });
  });

  it('throws a parse error for non-JSON or empty plans', () => {
    expect(() => parseLearningPlan('没有 JSON')).toThrow(AiRequestError);
    expect(() => parseLearningPlan('{"stages":[]}')).toThrow(AiRequestError);
    expect(() => parseLearningPlan('{"stages":[{"title":"阶段","items":[]}]}')).toThrow(
      AiRequestError,
    );
  });
});

describe('prompts', () => {
  it('includes the goal and requested JSON contract', () => {
    const messages = buildFrameworkMessages(GOAL);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].content).toContain('考研数学');
    expect(messages[1].content).toContain('基础阶段');
    expect(messages[1].content).toContain('"summary"');
  });

  it('keeps only the last twelve history turns and caps the new message', () => {
    const history = Array.from({ length: 20 }, (_, index) => ({
      role: index % 2 === 0 ? ('user' as const) : ('assistant' as const),
      content: `message-${index}`,
    }));
    const messages = buildChatMessages('长期任务：2 个', history, 'x'.repeat(5000));
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('长期任务：2 个');
    expect(messages).toHaveLength(14);
    expect(messages[1].content).toBe('message-8');
    const last = messages.at(-1);
    expect(typeof last?.content === 'string' ? last.content.length : 0).toBe(MAX_CHAT_MESSAGE);
  });

  it('builds multimodal user parts when images are attached', () => {
    const attachment: AiAttachment = {
      id: 'att-1',
      name: '题目.png',
      dataUrl: 'data:image/png;base64,abc',
    };
    const messages = buildChatMessages('', [], '看看这道题', [attachment]);
    const last = messages.at(-1);
    expect(Array.isArray(last?.content)).toBe(true);
    expect(last?.content).toEqual([
      { type: 'text', text: '看看这道题' },
      { type: 'image_url', image_url: { url: 'data:image/png;base64,abc' } },
    ]);
  });
});

describe('chatComplete', () => {
  it('posts to the chat completions endpoint and returns text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: '  下一步先做极限  ' } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await chatComplete(CONFIG, [{ role: 'user', content: '怎么学？' }]);
    expect(result.content).toBe('  下一步先做极限  ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: 'test-model',
      messages: [{ role: 'user', content: '怎么学？' }],
    });
  });

  it('rejects a missing config before making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(chatComplete({ baseUrl: '', model: '', apiKey: '' }, [])).rejects.toMatchObject({
      kind: 'config',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps HTTP failures to a useful error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('bad key', { status: 401 })));
    await expect(chatComplete(CONFIG, [])).rejects.toMatchObject({ kind: 'http', status: 401 });
  });

  it('maps network failures and abort signals', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(chatComplete(CONFIG, [])).rejects.toMatchObject({ kind: 'network' });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('The operation was aborted.', 'AbortError')),
    );
    await expect(chatComplete(CONFIG, [])).rejects.toMatchObject({ kind: 'abort' });
  });

  it('rejects malformed successful payloads', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('not json', { status: 200 })));
    await expect(chatComplete(CONFIG, [])).rejects.toMatchObject({ kind: 'parse' });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
    await expect(chatComplete(CONFIG, [])).rejects.toMatchObject({ kind: 'parse' });
  });

  it('generates a plan through the same client', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '{"summary":"先基础","stages":[{"title":"高数","items":["极限"]}]}',
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await generateLearningPlan(CONFIG, GOAL);
    expect(result.plan.stages[0].title).toBe('高数');
    expect(result.raw).toContain('先基础');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('describeAiError', () => {
  it('describes known and unknown failures', () => {
    expect(describeAiError(new AiRequestError('接口失败', 'http', 500))).toBe('接口失败');
    expect(describeAiError(new DOMException('aborted', 'AbortError'))).toBe('请求已取消。');
    expect(describeAiError(new Error('other'))).toBe('请求失败，请稍后重试。');
  });
});
