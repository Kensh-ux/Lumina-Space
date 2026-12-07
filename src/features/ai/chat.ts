import type { AiApiMessage, AiContentPart } from './aiClient';
import { trimAiText } from './aiClient';
import type { AiAttachment } from './sessions';

export const MAX_CHAT_MESSAGE = 4000;
export const MAX_CHAT_HISTORY = 12;

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
  attachments?: readonly AiAttachment[];
}

function historyContent(turn: ChatHistoryTurn): string {
  const content = trimAiText(turn.content, 2000);
  const imageCount = turn.attachments?.length ?? 0;
  if (imageCount === 0) {
    return content;
  }
  return `${content}${content ? '\n' : ''}（此条消息附带 ${imageCount} 张图片，历史中不重复发送）`;
}

export function buildChatMessages(
  contextText: string,
  history: readonly ChatHistoryTurn[],
  message: string,
  attachments: readonly AiAttachment[] = [],
): AiApiMessage[] {
  const system = [
    '你是 Lumina-Space 的 AI 学习助手，语气简洁、具体、鼓励人。',
    '你可以使用完整的 Markdown：标题、列表、表格、引用、代码块；不要输出 HTML。',
    '回答时优先给结论和下一步行动；引用用户数据时只使用下面快照里的内容，不要编造进度。',
    '如果用户发来图片，先描述与问题相关的部分，再回答；看不清就直说。',
    '如果信息不足，先问一个关键问题，不要长篇猜测。',
    '',
    '下面是应用从本机读取的数据快照（可能为空），仅用于回答：',
    '<context>',
    contextText || '（暂无数据）',
    '</context>',
  ].join('\n');

  const recent = history
    .filter((turn) => turn.role === 'user' || turn.role === 'assistant')
    .slice(-MAX_CHAT_HISTORY)
    .map((turn) => ({
      role: turn.role,
      content: historyContent(turn),
    })) as AiApiMessage[];

  const text = trimAiText(message, MAX_CHAT_MESSAGE) || (attachments.length > 0 ? '请看看这些图片。' : '');
  if (attachments.length === 0) {
    return [
      { role: 'system', content: system },
      ...recent,
      { role: 'user', content: text },
    ];
  }

  const parts: AiContentPart[] = [{ type: 'text', text }];
  for (const attachment of attachments) {
    parts.push({ type: 'image_url', image_url: { url: attachment.dataUrl } });
  }
  return [
    { role: 'system', content: system },
    ...recent,
    { role: 'user', content: parts },
  ];
}
