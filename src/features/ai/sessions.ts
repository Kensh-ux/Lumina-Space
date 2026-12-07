import { resolveAiStorage, AI_SESSIONS_KEY } from './aiConfig';

export const AI_SESSION_LIMIT = 30;
export const AI_MESSAGE_LIMIT = 80;
export const AI_MESSAGE_MAX_LENGTH = 8000;
export const AI_IMAGE_LIMIT = 3;
export const AI_IMAGE_DATA_URL_MAX_LENGTH = 900_000;
export const AI_SESSION_TITLE_MAX_LENGTH = 28;

export type AiChatRole = 'user' | 'assistant';

export interface AiAttachment {
  id: string;
  name: string;
  dataUrl: string;
}

export interface AiChatMessage {
  id: string;
  role: AiChatRole;
  content: string;
  createdAt: string;
  attachments?: AiAttachment[];
}

export interface AiChatSession {
  id: string;
  title: string;
  goalId: string | null;
  createdAt: string;
  updatedAt: string;
  messages: AiChatMessage[];
}

let idCounter = 0;

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

function trimToLength(value: string, maxLength: number): string {
  return Array.from(value.trim()).slice(0, maxLength).join('');
}

export function createChatSession(
  goalId: string | null = null,
  now: Date = new Date(),
): AiChatSession {
  const timestamp = now.toISOString();
  return {
    id: createId('chat'),
    title: '新会话',
    goalId,
    createdAt: timestamp,
    updatedAt: timestamp,
    messages: [],
  };
}

export function createChatMessage(
  role: AiChatRole,
  content: string,
  attachments: readonly AiAttachment[] = [],
  now: Date = new Date(),
): AiChatMessage {
  const message: AiChatMessage = {
    id: createId('msg'),
    role,
    content: trimToLength(content, AI_MESSAGE_MAX_LENGTH),
    createdAt: now.toISOString(),
  };
  if (attachments.length > 0) {
    message.attachments = attachments.slice(0, AI_IMAGE_LIMIT).map((attachment) => ({
      id: attachment.id,
      name: attachment.name,
      dataUrl: attachment.dataUrl,
    }));
  }
  return message;
}

export function autoSessionTitle(
  content: string,
  attachments: readonly AiAttachment[] = [],
): string {
  const firstLine = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (firstLine) {
    return trimToLength(firstLine, AI_SESSION_TITLE_MAX_LENGTH);
  }
  return attachments.length > 0 ? '图片对话' : '新会话';
}

export function appendChatMessage(
  session: AiChatSession,
  message: AiChatMessage,
): AiChatSession {
  const messages = [...session.messages, message].slice(-AI_MESSAGE_LIMIT);
  const shouldTitle =
    message.role === 'user' &&
    !session.messages.some((item) => item.role === 'user') &&
    session.title === '新会话';
  return {
    ...session,
    title: shouldTitle ? autoSessionTitle(message.content, message.attachments ?? []) : session.title,
    messages,
    updatedAt: message.createdAt,
  };
}

/** 撤回最后一轮：删掉最后一条用户消息及其后的助手回复。 */
export function undoLastExchange(session: AiChatSession): AiChatSession {
  let lastUserIndex = -1;
  for (let index = session.messages.length - 1; index >= 0; index -= 1) {
    if (session.messages[index].role === 'user') {
      lastUserIndex = index;
      break;
    }
  }
  if (lastUserIndex === -1) {
    return session;
  }
  const messages = session.messages.slice(0, lastUserIndex);
  const hasUserMessage = messages.some((message) => message.role === 'user');
  return {
    ...session,
    title: hasUserMessage ? session.title : '新会话',
    messages,
    updatedAt: new Date().toISOString(),
  };
}

export function renameChatSession(session: AiChatSession, title: string): AiChatSession {
  const nextTitle = trimToLength(title, AI_SESSION_TITLE_MAX_LENGTH);
  if (nextTitle.length === 0 || nextTitle === session.title) {
    return session;
  }
  return { ...session, title: nextTitle, updatedAt: new Date().toISOString() };
}

export function setSessionGoal(
  session: AiChatSession,
  goalId: string | null,
): AiChatSession {
  if (session.goalId === goalId) {
    return session;
  }
  return { ...session, goalId, updatedAt: new Date().toISOString() };
}

export function sortChatSessions(
  sessions: readonly AiChatSession[],
): AiChatSession[] {
  return [...sessions].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
  );
}

export function upsertChatSession(
  sessions: readonly AiChatSession[],
  session: AiChatSession,
): AiChatSession[] {
  const index = sessions.findIndex((item) => item.id === session.id);
  const next =
    index === -1
      ? [...sessions, session]
      : sessions.map((item) => (item.id === session.id ? session : item));
  return sortChatSessions(next).slice(0, AI_SESSION_LIMIT);
}

export function removeChatSession(
  sessions: readonly AiChatSession[],
  id: string,
): AiChatSession[] {
  return sessions.filter((session) => session.id !== id);
}

function normalizeAttachment(value: unknown): AiAttachment | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const attachment = value as Record<string, unknown>;
  if (typeof attachment.id !== 'string' || attachment.id.length === 0) {
    return null;
  }
  if (typeof attachment.dataUrl !== 'string' || !attachment.dataUrl.startsWith('data:image/')) {
    return null;
  }
  if (attachment.dataUrl.length > AI_IMAGE_DATA_URL_MAX_LENGTH) {
    return null;
  }
  return {
    id: attachment.id,
    name: typeof attachment.name === 'string' && attachment.name.trim() ? attachment.name : '图片',
    dataUrl: attachment.dataUrl,
  };
}

function normalizeMessage(value: unknown): AiChatMessage | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const message = value as Record<string, unknown>;
  if (message.role !== 'user' && message.role !== 'assistant') {
    return null;
  }
  if (typeof message.id !== 'string' || message.id.length === 0) {
    return null;
  }
  if (typeof message.createdAt !== 'string' || Number.isNaN(Date.parse(message.createdAt))) {
    return null;
  }
  const content =
    typeof message.content === 'string'
      ? trimToLength(message.content, AI_MESSAGE_MAX_LENGTH)
      : '';
  const attachments = Array.isArray(message.attachments)
    ? message.attachments
        .map((item) => normalizeAttachment(item))
        .filter((item): item is AiAttachment => item !== null)
        .slice(0, AI_IMAGE_LIMIT)
    : [];
  if (content.length === 0 && attachments.length === 0) {
    return null;
  }
  return {
    id: message.id,
    role: message.role,
    content,
    createdAt: message.createdAt,
    ...(attachments.length > 0 ? { attachments } : {}),
  };
}

function normalizeSession(value: unknown): AiChatSession | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const session = value as Record<string, unknown>;
  if (typeof session.id !== 'string' || session.id.length === 0) {
    return null;
  }
  if (typeof session.createdAt !== 'string' || Number.isNaN(Date.parse(session.createdAt))) {
    return null;
  }
  const messages = Array.isArray(session.messages)
    ? session.messages
        .map((item) => normalizeMessage(item))
        .filter((item): item is AiChatMessage => item !== null)
        .slice(-AI_MESSAGE_LIMIT)
    : [];
  const firstUser = messages.find((message) => message.role === 'user');
  const title =
    typeof session.title === 'string' && session.title.trim()
      ? trimToLength(session.title, AI_SESSION_TITLE_MAX_LENGTH)
      : firstUser
        ? autoSessionTitle(firstUser.content, firstUser.attachments ?? [])
        : '新会话';
  const updatedAt =
    typeof session.updatedAt === 'string' && !Number.isNaN(Date.parse(session.updatedAt))
      ? session.updatedAt
      : session.createdAt;
  return {
    id: session.id,
    title,
    goalId: typeof session.goalId === 'string' && session.goalId.length > 0 ? session.goalId : null,
    createdAt: session.createdAt,
    updatedAt,
    messages,
  };
}

export function normalizeChatSessions(value: unknown): AiChatSession[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'object' && value !== null && Array.isArray((value as { sessions?: unknown }).sessions)
      ? ((value as { sessions: unknown[] }).sessions)
      : [];
  return sortChatSessions(
    raw
      .map((item) => normalizeSession(item))
      .filter((item): item is AiChatSession => item !== null),
  ).slice(0, AI_SESSION_LIMIT);
}

export function loadChatSessions(storage?: Storage | null): AiChatSession[] {
  const target = resolveAiStorage(storage);
  if (!target) {
    return [];
  }
  try {
    const raw = target.getItem(AI_SESSIONS_KEY);
    if (!raw) {
      return [];
    }
    return normalizeChatSessions(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveChatSessions(
  sessions: readonly AiChatSession[],
  storage?: Storage | null,
): boolean {
  const target = resolveAiStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.setItem(
      AI_SESSIONS_KEY,
      JSON.stringify({ version: 1, sessions: sortChatSessions(sessions).slice(0, AI_SESSION_LIMIT) }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearChatSessions(storage?: Storage | null): void {
  const target = resolveAiStorage(storage);
  if (!target) {
    return;
  }
  try {
    target.removeItem(AI_SESSIONS_KEY);
  } catch {
    // 存储不可用时保持沉默。
  }
}
