import { describe, expect, it } from 'vitest';
import {
  AI_SESSION_LIMIT,
  appendChatMessage,
  autoSessionTitle,
  clearChatSessions,
  createChatMessage,
  createChatSession,
  loadChatSessions,
  normalizeChatSessions,
  removeChatSession,
  saveChatSessions,
  setSessionGoal,
  undoLastExchange,
  upsertChatSession,
  type AiAttachment,
  type AiChatSession,
} from '../src/features/ai/sessions';
import { AI_SESSIONS_KEY } from '../src/features/ai/aiConfig';

const NOW = new Date('2026-11-29T08:00:00.000Z');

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

const IMAGE: AiAttachment = {
  id: 'att-1',
  name: '截图.png',
  dataUrl: 'data:image/png;base64,abc',
};

describe('chat sessions', () => {
  it('titles a session from the first user line and keeps later titles', () => {
    let session = createChatSession(null, NOW);
    session = appendChatMessage(
      session,
      createChatMessage('user', '  第一行标题\n第二行', [], NOW),
    );
    expect(session.title).toBe('第一行标题');
    session = appendChatMessage(
      session,
      createChatMessage('user', '后面这句不改标题', [], NOW),
    );
    expect(session.title).toBe('第一行标题');
  });

  it('falls back to an image title and a default title', () => {
    expect(autoSessionTitle('', [IMAGE])).toBe('图片对话');
    expect(autoSessionTitle('   ')).toBe('新会话');
    expect(autoSessionTitle('  \n 真正的第一行  \n第二行')).toBe('真正的第一行');
  });

  it('undoes the last user turn and following assistant reply', () => {
    let session = createChatSession('goal-1', NOW);
    session = appendChatMessage(session, createChatMessage('user', '第一问', [], NOW));
    session = appendChatMessage(session, createChatMessage('assistant', '第一答', [], NOW));
    session = appendChatMessage(session, createChatMessage('user', '第二问', [], NOW));
    session = appendChatMessage(session, createChatMessage('assistant', '第二答', [], NOW));

    session = undoLastExchange(session);
    expect(session.messages.map((message) => message.content)).toEqual(['第一问', '第一答']);
    expect(session.title).toBe('第一问');

    session = undoLastExchange(session);
    expect(session.messages).toEqual([]);
    expect(session.title).toBe('新会话');
    expect(undoLastExchange(session)).toBe(session);
  });

  it('updates the session goal only when it changes', () => {
    const session = createChatSession(null, NOW);
    const assigned = setSessionGoal(session, 'goal-1');
    expect(assigned.goalId).toBe('goal-1');
    expect(setSessionGoal(assigned, 'goal-1')).toBe(assigned);
    expect(setSessionGoal(assigned, null).goalId).toBeNull();
  });

  it('sorts upserted sessions and keeps the newest thirty', () => {
    let sessions: AiChatSession[] = [];
    for (let index = 0; index < 32; index += 1) {
      const session = createChatSession(null, new Date(NOW.getTime() + index * 1000));
      sessions = upsertChatSession(sessions, session);
    }
    expect(sessions).toHaveLength(AI_SESSION_LIMIT);
    expect(sessions[0].createdAt).toBe(new Date(NOW.getTime() + 31_000).toISOString());
    expect(sessions.some((session) => session.createdAt === NOW.toISOString())).toBe(false);
    expect(removeChatSession(sessions, sessions[0].id)).toHaveLength(AI_SESSION_LIMIT - 1);
  });

  it('normalizes broken sessions, messages and attachments', () => {
    const sessions = normalizeChatSessions({
      sessions: [
        {
          id: 'ok',
          createdAt: '2026-11-20T00:00:00.000Z',
          updatedAt: '2026-11-21T00:00:00.000Z',
          messages: [
            {
              id: 'm1',
              role: 'user',
              content: '  你好  ',
              createdAt: '2026-11-20T00:00:00.000Z',
              attachments: [
                { id: 'a1', dataUrl: 'data:image/png;base64,abc' },
                { id: 'bad', dataUrl: 'javascript:alert(1)' },
              ],
            },
            { id: 'm2', role: 'system', content: 'x', createdAt: '2026-11-20T00:00:00.000Z' },
          ],
        },
        { id: 'broken', createdAt: 'not-a-date', messages: [] },
        'nope',
      ],
    });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].title).toBe('你好');
    expect(sessions[0].messages).toHaveLength(1);
    expect(sessions[0].messages[0].attachments).toEqual([
      { id: 'a1', name: '图片', dataUrl: 'data:image/png;base64,abc' },
    ]);
    expect(normalizeChatSessions(null)).toEqual([]);
  });

  it('saves, loads and clears sessions from storage', () => {
    const storage = memoryStorage();
    const session = appendChatMessage(
      createChatSession('goal-1', NOW),
      createChatMessage('user', '保存我', [], NOW),
    );
    expect(saveChatSessions([session], storage)).toBe(true);
    expect(storage.getItem(AI_SESSIONS_KEY)).toContain('保存我');
    expect(loadChatSessions(storage).map((item) => item.title)).toEqual(['保存我']);
    clearChatSessions(storage);
    expect(loadChatSessions(storage)).toEqual([]);
    expect(saveChatSessions([session], null)).toBe(false);
  });
});
