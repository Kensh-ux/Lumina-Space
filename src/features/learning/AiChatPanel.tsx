import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import type { LearningGoal } from '../../lib/types';
import {
  AiRequestError,
  MAX_ASSISTANT_HISTORY,
  MAX_ASSISTANT_MESSAGE,
  buildAssistantMessages,
  chatComplete,
  describeAiError,
  type AiMessage,
} from './ai';
import type { AiConfig } from './aiConfig';
import styles from './AiAssistant.module.css';

interface AiChatPanelProps {
  goal: LearningGoal;
  config: AiConfig;
}

const SUGGESTIONS = ['这周先做什么？', '帮我检查一下现在的计划', '我有点卡住，下一步怎么走？'];

export default function AiChatPanel({ goal, config }: AiChatPanelProps) {
  const [history, setHistory] = useState<AiMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setHistory([]);
    setInput('');
    setError('');
    abortRef.current?.abort();
  }, [goal.id]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    const target = scrollRef.current;
    if (target) {
      target.scrollTop = target.scrollHeight;
    }
  }, [history, sending, error]);

  const send = async () => {
    const message = input.trim();
    if (message.length === 0 || sending) {
      return;
    }
    const userMessage: AiMessage = { role: 'user', content: message };
    const previous = history;
    setHistory([...previous, userMessage].slice(-MAX_ASSISTANT_HISTORY));
    setInput('');
    setError('');
    setSending(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await chatComplete(
        config,
        buildAssistantMessages(goal, previous, message),
        controller.signal,
      );
      setHistory((current) =>
        [...current, { role: 'assistant' as const, content: result.content }].slice(
          -MAX_ASSISTANT_HISTORY,
        ),
      );
    } catch (requestError) {
      if (!(requestError instanceof AiRequestError && requestError.kind === 'abort')) {
        setError(describeAiError(requestError));
      }
    } finally {
      setSending(false);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <div className={styles.chatPanel}>
      <div className={styles.chatToolbar}>
        <span>{history.length > 0 ? `${history.length} 条对话` : '围绕当前任务提问'}</span>
        {history.length > 0 ? (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => {
              setHistory([]);
              setError('');
            }}
          >
            清空对话
          </button>
        ) : null}
      </div>

      <div className={styles.messages} ref={scrollRef} aria-live="polite">
        {history.length === 0 ? (
          <div className={styles.chatEmpty}>
            <span aria-hidden="true">✦</span>
            <p>需要有人一起拆解计划时，可以从这里开始。</p>
            <div className={styles.suggestions}>
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className={styles.suggestion}
                  onClick={() => {
                    setInput(suggestion);
                    inputRef.current?.focus();
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          history.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={styles.message}
              data-role={message.role}
            >
              <span className={styles.messageRole}>
                {message.role === 'user' ? '你' : '助手'}
              </span>
              <p>{message.content}</p>
            </div>
          ))
        )}
        {sending ? (
          <div className={styles.message} data-role="assistant">
            <span className={styles.messageRole}>助手</span>
            <p className={styles.typing}>正在思考…</p>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <form className={styles.composer} onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          className={styles.composerInput}
          value={input}
          maxLength={MAX_ASSISTANT_MESSAGE}
          rows={3}
          placeholder="例如：我只有晚上两小时，这周怎么安排？"
          aria-label="给助手发消息"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className={styles.composerMeta}>
          <span>
            {input.length}/{MAX_ASSISTANT_MESSAGE}
          </span>
          {sending ? (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => abortRef.current?.abort()}
            >
              停止
            </button>
          ) : (
            <button type="submit" className={styles.primaryButton} disabled={input.trim().length === 0}>
              发送
            </button>
          )}
        </div>
      </form>
    </div>
  );
}