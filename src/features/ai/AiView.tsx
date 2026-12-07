import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ChangeEvent,
  ClipboardEvent as ReactClipboardEvent,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import ConfirmDialog from '../../lib/ConfirmDialog';
import type { LearningGoal } from '../../lib/types';
import {
  AiRequestError,
  chatComplete,
  describeAiError,
} from './aiClient';
import {
  isAiConfigured,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
} from './aiConfig';
import AiConfigDialog from './AiConfigDialog';
import AiFrameworkDialog from './AiFrameworkDialog';
import { MAX_CHAT_MESSAGE, buildChatMessages } from './chat';
import type { AiLearningPlan } from './framework';
import { prepareImage } from './image';
import MarkdownContent from './markdown';
import {
  AI_IMAGE_LIMIT,
  AI_SESSION_LIMIT,
  appendChatMessage,
  createChatMessage,
  createChatSession,
  loadChatSessions,
  removeChatSession,
  renameChatSession,
  saveChatSessions,
  setSessionGoal,
  sortChatSessions,
  undoLastExchange,
  upsertChatSession,
  type AiAttachment,
  type AiChatMessage,
  type AiChatSession,
} from './sessions';
import styles from './Ai.module.css';

export interface AiContextSnapshot {
  text: string;
  summary: string;
}

interface AiViewProps {
  goals: readonly LearningGoal[];
  initialGoalId?: string | null;
  buildContext: (goalId: string | null) => AiContextSnapshot;
  onApplyPlan: (goalId: string, plan: AiLearningPlan, mode: 'merge' | 'replace') => boolean;
  onCreateLearningTask: () => void;
}

interface InitialAiState {
  sessions: AiChatSession[];
  activeId: string | null;
  focusGoalId: string | null;
}

const QUICK_PROMPTS = [
  '今天剩下的时间，先推进哪三件事？',
  '按我现在的进度，下一步该做什么？',
  '帮我安排这周的学习节奏。',
  '解释一个我一直没懂的概念。',
];

function createInitialState(initialGoalId: string | null): InitialAiState {
  const loaded = loadChatSessions();
  const activeId = loaded[0]?.id ?? null;
  let sessions = loaded;
  if (initialGoalId && activeId) {
    const active = loaded[0];
    const updated = setSessionGoal(active, initialGoalId);
    if (updated !== active) {
      sessions = upsertChatSession(sessions, updated);
    }
  }
  return {
    sessions,
    activeId,
    focusGoalId: initialGoalId ?? (activeId ? loaded[0].goalId : null),
  };
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (value: number) => String(value).padStart(2, '0');
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? time
    : `${date.getMonth() + 1}/${date.getDate()} ${time}`;
}

function historyTurns(messages: readonly AiChatMessage[]) {
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
    attachments: message.attachments,
  }));
}

export default function AiView({
  goals,
  initialGoalId = null,
  buildContext,
  onApplyPlan,
  onCreateLearningTask,
}: AiViewProps) {
  const [initial] = useState(() => createInitialState(initialGoalId));
  const [sessions, setSessions] = useState(initial.sessions);
  const [activeId, setActiveId] = useState<string | null>(initial.activeId);
  const [focusGoalId, setFocusGoalId] = useState<string | null>(initial.focusGoalId);
  const [config, setConfig] = useState<AiConfig>(() => loadAiConfig());
  const [configOpen, setConfigOpen] = useState(false);
  const [frameworkOpen, setFrameworkOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [errorSessionId, setErrorSessionId] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [notice, setNotice] = useState('');
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<AiAttachment[]>([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AiChatSession | null>(null);
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const focusSelectId = useId();

  const configured = isAiConfigured(config);
  const activeSession = sessions.find((session) => session.id === activeId) ?? null;
  const activeMessages = activeSession?.messages ?? [];
  const messageCount = activeMessages.length;
  const focusGoal = goals.find((goal) => goal.id === focusGoalId) ?? null;
  const contextPreview = useMemo(
    () => buildContext(focusGoalId),
    [buildContext, focusGoalId],
  );
  const hasUserMessage = activeMessages.some((message) => message.role === 'user');
  const canRetry =
    Boolean(error) &&
    errorSessionId === activeSession?.id &&
    activeMessages.at(-1)?.role === 'user' &&
    !loading;

  useEffect(() => {
    if (initial.sessions.length > 0 && !saveChatSessions(initial.sessions)) {
      setStorageWarning(true);
    }
  }, [initial]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const element = messagesRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [activeId, messageCount, loading, error]);

  const applySessions = (next: readonly AiChatSession[]) => {
    const sorted = sortChatSessions(next).slice(0, AI_SESSION_LIMIT);
    sessionsRef.current = sorted;
    setSessions(sorted);
    if (!saveChatSessions(sorted)) {
      setStorageWarning(true);
    }
  };

  const stopRequest = () => {
    const controller = abortRef.current;
    abortRef.current = null;
    controller?.abort();
    setLoading(false);
    setLoadingSessionId(null);
  };

  const runCompletion = async (
    session: AiChatSession,
    history: readonly AiChatMessage[],
    userMessage: AiChatMessage,
  ) => {
    if (!isAiConfigured(config)) {
      setConfigOpen(true);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setLoadingSessionId(session.id);
    setError('');
    setErrorSessionId(null);
    try {
      const context = buildContext(session.goalId);
      const messages = buildChatMessages(
        context.text,
        historyTurns(history),
        userMessage.content,
        userMessage.attachments ?? [],
      );
      const result = await chatComplete(config, messages, controller.signal);
      const assistant = createChatMessage('assistant', result.content);
      const latest = sessionsRef.current.find((item) => item.id === session.id);
      if (latest) {
        applySessions(
          upsertChatSession(sessionsRef.current, appendChatMessage(latest, assistant)),
        );
      }
    } catch (requestError) {
      if (!(requestError instanceof AiRequestError && requestError.kind === 'abort')) {
        setError(describeAiError(requestError));
        setErrorSessionId(session.id);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
        setLoadingSessionId(null);
      }
    }
  };

  const sendMessage = () => {
    if (loading || imageBusy) {
      return;
    }
    const content = text.trim();
    if (!content && attachments.length === 0) {
      return;
    }
    if (!configured) {
      setConfigOpen(true);
      return;
    }
    const current = activeId
      ? sessionsRef.current.find((session) => session.id === activeId) ?? null
      : null;
    const session = current ?? createChatSession(focusGoalId);
    const userMessage = createChatMessage('user', content, attachments);
    const history = session.messages;
    const withUser = appendChatMessage(session, userMessage);
    setActiveId(withUser.id);
    setFocusGoalId(withUser.goalId);
    applySessions(upsertChatSession(sessionsRef.current, withUser));
    setText('');
    setAttachments([]);
    setImageError('');
    setRenaming(false);
    void runCompletion(withUser, history, userMessage);
  };

  const retryLast = () => {
    if (!activeSession || loading) {
      return;
    }
    let lastUserIndex = -1;
    for (let index = activeSession.messages.length - 1; index >= 0; index -= 1) {
      if (activeSession.messages[index].role === 'user') {
        lastUserIndex = index;
        break;
      }
    }
    if (lastUserIndex === -1) {
      return;
    }
    const userMessage = activeSession.messages[lastUserIndex];
    const history = activeSession.messages.slice(0, lastUserIndex);
    setError('');
    void runCompletion(activeSession, history, userMessage);
  };

  const selectSession = (session: AiChatSession) => {
    if (session.id === activeId) {
      return;
    }
    stopRequest();
    setActiveId(session.id);
    setFocusGoalId(session.goalId);
    setError('');
    setErrorSessionId(null);
    setRenaming(false);
    setText('');
    setAttachments([]);
    setImageError('');
  };

  const startNewChat = () => {
    stopRequest();
    setActiveId(null);
    setError('');
    setErrorSessionId(null);
    setRenaming(false);
    setText('');
    setAttachments([]);
    setImageError('');
    textareaRef.current?.focus();
  };

  const changeFocus = (value: string) => {
    const nextGoalId = value === '' ? null : value;
    setFocusGoalId(nextGoalId);
    if (activeSession) {
      const updated = setSessionGoal(activeSession, nextGoalId);
      if (updated !== activeSession) {
        applySessions(upsertChatSession(sessionsRef.current, updated));
      }
    }
  };

  const beginRename = () => {
    if (!activeSession) {
      return;
    }
    setRenameDraft(activeSession.title);
    setRenaming(true);
  };

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeSession) {
      return;
    }
    const updated = renameChatSession(activeSession, renameDraft);
    if (updated !== activeSession) {
      applySessions(upsertChatSession(sessionsRef.current, updated));
    }
    setRenaming(false);
  };

  const undoLast = () => {
    if (!activeSession || loading) {
      return;
    }
    const lastUser = [...activeSession.messages]
      .reverse()
      .find((message) => message.role === 'user');
    const next = undoLastExchange(activeSession);
    if (next === activeSession) {
      return;
    }
    applySessions(upsertChatSession(sessionsRef.current, next));
    setError('');
    setErrorSessionId(null);
    if (lastUser) {
      setText(lastUser.content);
      setAttachments(lastUser.attachments ?? []);
    }
  };

  const confirmDelete = () => {
    if (!deleteTarget) {
      return;
    }
    const wasActive = deleteTarget.id === activeId;
    const remaining = removeChatSession(sessionsRef.current, deleteTarget.id);
    if (wasActive) {
      stopRequest();
      setActiveId(remaining[0]?.id ?? null);
      setFocusGoalId(remaining[0]?.goalId ?? focusGoalId);
      setRenaming(false);
      setError('');
      setErrorSessionId(null);
    }
    applySessions(remaining);
    setDeleteTarget(null);
  };

  const addImages = async (files: readonly File[]) => {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (images.length === 0) {
      return;
    }
    const slots = AI_IMAGE_LIMIT - attachments.length;
    if (slots <= 0) {
      setImageError(`每条消息最多 ${AI_IMAGE_LIMIT} 张图片。`);
      return;
    }
    setImageBusy(true);
    setImageError('');
    const prepared: AiAttachment[] = [];
    let failed = '';
    for (const file of images.slice(0, slots)) {
      try {
        prepared.push(await prepareImage(file));
      } catch (prepareError) {
        failed = prepareError instanceof Error ? prepareError.message : '图片处理失败。';
      }
    }
    setAttachments((previous) => [...previous, ...prepared].slice(0, AI_IMAGE_LIMIT));
    setImageBusy(false);
    if (failed) {
      setImageError(failed);
    } else if (images.length > slots) {
      setImageError(`每条消息最多 ${AI_IMAGE_LIMIT} 张图片，多余的已忽略。`);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    void addImages(files);
  };

  const handlePaste = (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files).filter((file) =>
      file.type.startsWith('image/'),
    );
    if (files.length > 0) {
      event.preventDefault();
      void addImages(files);
    }
  };

  const handleComposerKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendMessage();
    }
  };

  const openFramework = () => {
    if (!configured) {
      setConfigOpen(true);
      return;
    }
    setFrameworkOpen(true);
  };

  const saveConfig = (next: AiConfig) => {
    if (!saveAiConfig(next)) {
      return false;
    }
    setConfig(next);
    setConfigOpen(false);
    return true;
  };

  const applyPlan = (
    goalId: string,
    plan: AiLearningPlan,
    mode: 'merge' | 'replace',
  ): boolean => {
    const applied = onApplyPlan(goalId, plan, mode);
    if (applied) {
      const title = goals.find((goal) => goal.id === goalId)?.title ?? '任务';
      setNotice(`已把新框架应用到「${title}」。`);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => setNotice(''), 4000);
    }
    return applied;
  };

  const goalTitle = (goalId: string | null) =>
    goals.find((goal) => goal.id === goalId)?.title ?? '全部任务';

  return (
    <section className={styles.aiPage} aria-label="AI 助手">
      <header className={styles.pageHeader}>
        <div className={styles.headerCopy}>
          <p className={styles.eyebrow}>全局助手</p>
          <h1 className={styles.pageTitle}>AI 助手</h1>
          <p className={styles.pageSubtitle}>
            读得到你的任务、进度与专注记录；会话只留在这台设备。
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setConfigOpen(true)}
          >
            接口设置
          </button>
          <button type="button" className={styles.primaryButton} onClick={openFramework}>
            ✦ 生成学习框架
          </button>
        </div>
      </header>

      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}

      <div className={styles.aiLayout}>
        <aside className={styles.sessionRail} aria-label="会话列表">
          <div className={styles.railHead}>
            <div>
              <p className={styles.railTitle}>会话</p>
              <p className={styles.railCount}>
                {sessions.length > 0 ? `${sessions.length} 个` : '还没有保存的会话'}
              </p>
            </div>
            <button type="button" className={styles.railNew} onClick={startNewChat}>
              + 新建
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className={styles.railEmpty}>发第一句话，就会自动保存为一个会话。</p>
          ) : (
            <ul className={styles.sessionList}>
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className={styles.sessionItem}
                  data-active={session.id === activeId}
                >
                  <button
                    type="button"
                    className={styles.sessionButton}
                    aria-current={session.id === activeId ? 'true' : undefined}
                    onClick={() => selectSession(session)}
                  >
                    <span className={styles.sessionTitle}>{session.title}</span>
                    <span className={styles.sessionMeta}>
                      {goalTitle(session.goalId)} · {session.messages.length} 条 ·{' '}
                      {formatWhen(session.updatedAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.sessionDelete}
                    aria-label={`删除会话 ${session.title}`}
                    title="删除会话"
                    onClick={() => setDeleteTarget(session)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className={styles.railNote}>
            最多保留 {AI_SESSION_LIMIT} 个会话，图片会压缩后一并存进 localStorage。
          </p>
        </aside>

        <section className={styles.chatPane} aria-label="对话">
          <header className={styles.chatHead}>
            <div className={styles.chatTitleGroup}>
              {renaming && activeSession ? (
                <form className={styles.renameForm} onSubmit={submitRename}>
                  <input
                    className={styles.renameInput}
                    value={renameDraft}
                    maxLength={28}
                    autoFocus
                    aria-label="会话名称"
                    onChange={(event) => setRenameDraft(event.target.value)}
                    onBlur={() => setRenaming(false)}
                  />
                </form>
              ) : (
                <h2 className={styles.chatTitle}>{activeSession?.title ?? '新对话'}</h2>
              )}
              <p className={styles.chatMeta}>
                {activeSession
                  ? `${activeMessages.length} 条消息 · 更新于 ${formatWhen(activeSession.updatedAt)}`
                  : '发送后自动保存为会话'}
              </p>
            </div>
            <div className={styles.chatActions}>
              {activeSession ? (
                <button type="button" className={styles.chatAction} onClick={beginRename}>
                  重命名
                </button>
              ) : null}
              <button
                type="button"
                className={styles.chatAction}
                disabled={!activeSession || !hasUserMessage || loading}
                title="删掉最后一轮提问和回答"
                onClick={undoLast}
              >
                撤回
              </button>
              {activeSession ? (
                <button
                  type="button"
                  className={`${styles.chatAction} ${styles.chatActionDanger}`}
                  onClick={() => setDeleteTarget(activeSession)}
                >
                  删除
                </button>
              ) : null}
            </div>
          </header>

          <div className={styles.focusBar}>
            <label className={styles.focusLabel} htmlFor={focusSelectId}>
              <span>聚焦任务</span>
              <select
                id={focusSelectId}
                className={styles.focusSelect}
                value={focusGoalId ?? ''}
                onChange={(event) => changeFocus(event.target.value)}
              >
                <option value="">全部任务（不指定）</option>
                {goals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title}
                  </option>
                ))}
              </select>
            </label>
            <span className={styles.contextBadge} title={contextPreview.summary}>
              已读取：{contextPreview.summary || '暂无数据'}
              {focusGoal ? ` · ${focusGoal.title}` : ''}
            </span>
          </div>

          <details className={styles.contextBox}>
            <summary>查看这次会发给 AI 的数据快照</summary>
            <pre>{contextPreview.text || '（暂无数据）'}</pre>
          </details>

          <div ref={messagesRef} className={styles.messages} role="log" aria-live="polite">
            {activeMessages.length === 0 ? (
              <div className={styles.chatEmpty}>
                <span className={styles.orbGlyph} aria-hidden="true">
                  ✦
                </span>
                <h3>今天想推进哪件事？</h3>
                <p>
                  可以直接问，也可以先切换聚焦任务，让 AI 看到对应进度。支持贴一张笔记、题目或书页截图。
                </p>
                <div className={styles.quickPrompts}>
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className={styles.quickPrompt}
                      onClick={() => {
                        setText(prompt);
                        textareaRef.current?.focus();
                      }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
                <p className={styles.privacyLine}>会话只保存在本机，不会自动同步。</p>
              </div>
            ) : (
              activeMessages.map((message) => (
                <article
                  key={message.id}
                  className={`${styles.message} ${
                    message.role === 'user' ? styles.userMessage : styles.assistantMessage
                  }`}
                >
                  <header className={styles.messageHead}>
                    <span className={styles.messageAuthor}>
                      {message.role === 'user' ? '你' : '✦ Lumina'}
                    </span>
                    <time dateTime={message.createdAt}>{formatWhen(message.createdAt)}</time>
                  </header>
                  {message.attachments && message.attachments.length > 0 ? (
                    <div className={styles.messageImages}>
                      {message.attachments.map((attachment) => (
                        <img
                          key={attachment.id}
                          src={attachment.dataUrl}
                          alt={attachment.name}
                          loading="lazy"
                        />
                      ))}
                    </div>
                  ) : null}
                  {message.role === 'assistant' ? (
                    <MarkdownContent content={message.content} />
                  ) : message.content ? (
                    <p className={styles.userText}>{message.content}</p>
                  ) : null}
                </article>
              ))
            )}

            {loading && loadingSessionId === activeSession?.id ? (
              <div className={styles.typingRow} role="status">
                <span className={styles.typingDot} aria-hidden="true" />
                <span>正在思考…</span>
                <button type="button" className={styles.inlineAction} onClick={stopRequest}>
                  停止
                </button>
              </div>
            ) : null}

            {error && errorSessionId === activeSession?.id ? (
              <div className={styles.errorBanner} role="alert">
                <span>{error}</span>
                <div className={styles.errorActions}>
                  {canRetry ? (
                    <button type="button" className={styles.inlineAction} onClick={retryLast}>
                      重试
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.inlineAction}
                    onClick={() => setError('')}
                  >
                    关闭
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {storageWarning ? (
            <p className={styles.storageWarning} role="status">
              本地存储空间不足，最近的会话可能没有被记住。可以删掉旧会话或更少的图片后再试。
            </p>
          ) : null}

          {configured ? (
            <form
              className={styles.composer}
              onSubmit={(event) => {
                event.preventDefault();
                sendMessage();
              }}
            >
              {attachments.length > 0 ? (
                <div className={styles.attachmentRow}>
                  {attachments.map((attachment) => (
                    <span key={attachment.id} className={styles.attachmentChip}>
                      <img src={attachment.dataUrl} alt="" />
                      <span>{attachment.name}</span>
                      <button
                        type="button"
                        aria-label={`移除图片 ${attachment.name}`}
                        onClick={() =>
                          setAttachments((previous) =>
                            previous.filter((item) => item.id !== attachment.id),
                          )
                        }
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              {imageError ? (
                <p className={styles.imageError} role="alert">
                  {imageError}
                </p>
              ) : null}
              <textarea
                ref={textareaRef}
                className={styles.composerInput}
                value={text}
                rows={3}
                maxLength={MAX_CHAT_MESSAGE}
                placeholder="问点什么，或者贴一张截图…（Enter 发送，Shift+Enter 换行）"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                onPaste={handlePaste}
              />
              <div className={styles.composerBar}>
                <div className={styles.composerTools}>
                  <input
                    ref={fileInputRef}
                    className={styles.hiddenInput}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    className={styles.toolButton}
                    disabled={imageBusy || attachments.length >= AI_IMAGE_LIMIT || loading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {imageBusy ? '处理图片…' : '+ 图片'}
                  </button>
                  <span className={styles.toolCount}>
                    {attachments.length}/{AI_IMAGE_LIMIT}
                  </span>
                  <span className={styles.charCount}>
                    {text.length}/{MAX_CHAT_MESSAGE}
                  </span>
                </div>
                <div className={styles.composerSend}>
                  {loading ? (
                    <button type="button" className={styles.stopButton} onClick={stopRequest}>
                      停止
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={
                      loading ||
                      imageBusy ||
                      (!text.trim() && attachments.length === 0)
                    }
                  >
                    发送
                  </button>
                </div>
              </div>
              <p className={styles.composerHint}>
                模型：{config.model || '未配置'} · 请求从浏览器直接发出
              </p>
            </form>
          ) : (
            <div className={styles.setupCard}>
              <div>
                <h3>先接入一个 AI 接口</h3>
                <p>
                  支持 OpenAI 兼容的 <code>/chat/completions</code>。密钥只保存在本机
                  localStorage，不随导出上传。
                </p>
              </div>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setConfigOpen(true)}
              >
                填写接口地址与 Key
              </button>
            </div>
          )}
        </section>
      </div>

      {configOpen ? (
        <AiConfigDialog
          initial={config}
          onSave={saveConfig}
          onClose={() => setConfigOpen(false)}
        />
      ) : null}

      {frameworkOpen ? (
        <AiFrameworkDialog
          goals={goals}
          initialGoalId={focusGoalId}
          config={config}
          onApply={applyPlan}
          onCreateTask={onCreateLearningTask}
          onClose={() => setFrameworkOpen(false)}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="删除这个会话？"
          message={`「${deleteTarget.title}」的 ${deleteTarget.messages.length} 条消息和图片都会被删除，此操作不可撤销。`}
          confirmLabel="删除会话"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </section>
  );
}
