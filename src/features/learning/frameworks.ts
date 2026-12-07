import type { LearningGoal, LearningGoalKind } from '../../lib/types';
import {
  applyLearningPlan,
  createLearningGoal,
  type LearningPlanStage,
} from './learning';

export interface LearningFrameworkExample {
  /** 示例对应的目标类型；custom 没有示例。 */
  kind: Exclude<LearningGoalKind, 'custom'>;
  /** 类型标签，如「大目标 · 多科目」。 */
  label: string;
  /** 仅用于展示的 emoji。 */
  icon: string;
  /** 首屏卡片上的推荐语。 */
  guessLabel: string;
  title: string;
  description: string;
  targetDate?: string | null;
  stages: LearningPlanStage[];
  reading?: { totalPages: number; currentPage: number };
  sprint?: { targetScore: number | null };
}

export const LEARNING_KIND_LABELS: Record<LearningGoalKind, string> = {
  exam: '大目标 · 多科目',
  skill: '小目标 · 语言技能',
  reading: '阅读',
  sprint: '考试冲刺',
  course: '课程 / 公开课',
  custom: '自定义',
};

export function getLearningKindLabel(kind: LearningGoalKind): string {
  return LEARNING_KIND_LABELS[kind];
}

export interface LearningKindOption {
  kind: LearningGoalKind;
  label: string;
  icon: string;
  tagline: string;
  description: string;
}

export const LEARNING_KIND_OPTIONS: readonly LearningKindOption[] = [
  {
    kind: 'exam',
    label: LEARNING_KIND_LABELS.exam,
    icon: '🎯',
    tagline: '多科目并行，按科目往下拆',
    description:
      '适合考研、统考这类要同时推进多个科目的目标。每个科目就是一个阶段，可以单独添加小任务和复习。',
  },
  {
    kind: 'skill',
    label: LEARNING_KIND_LABELS.skill,
    icon: '💻',
    tagline: '一条阶梯，从基础到做出东西',
    description:
      '适合学一门语言、工具或技能。按基础、进阶、项目分成阶段，每天勾掉一个小任务。',
  },
  {
    kind: 'reading',
    label: LEARNING_KIND_LABELS.reading,
    icon: '📖',
    tagline: '页码进度 + 章节 + 阅读随感',
    description:
      '适合读完一本书。总页数决定进度条，章节用来拆读，随手记下的感悟会按页码收好。',
  },
  {
    kind: 'sprint',
    label: LEARNING_KIND_LABELS.sprint,
    icon: '⏱️',
    tagline: '倒计时 + 模考趋势 + 今日训练',
    description:
      '适合考试临近的冲刺。盯着倒计时，记录每次模考分数，再按题型安排每天的训练。',
  },
  {
    kind: 'course',
    label: LEARNING_KIND_LABELS.course,
    icon: '🎓',
    tagline: '按周推进的课程大纲',
    description:
      '适合公开课、网课或学校课程。一周一个阶段，把看完课、完成作业拆成可勾选的小任务。',
  },
  {
    kind: 'custom',
    label: LEARNING_KIND_LABELS.custom,
    icon: '✏️',
    tagline: '不套示例，从空白开始',
    description:
      '没有合适的类型时选它。自己起标题、拆阶段，数据结构和其余类型完全一样。',
  },
];

export function getLearningKindOption(kind: LearningGoalKind): LearningKindOption {
  return (
    LEARNING_KIND_OPTIONS.find((option) => option.kind === kind) ??
    LEARNING_KIND_OPTIONS[LEARNING_KIND_OPTIONS.length - 1]
  );
}

export const LEARNING_FRAMEWORK_EXAMPLES: readonly LearningFrameworkExample[] = [
  {
    kind: 'exam',
    label: '大目标 · 多科目',
    icon: '🎯',
    guessLabel: '猜你想选：408 考研',
    title: '408 考研',
    description:
      '政治、英语一、数学一、408 四科并行，按基础、强化、真题三轮推进；适合 2026 年 12 月考试。',
    targetDate: '2026-12-20',
    stages: [
      {
        title: '政治',
        items: ['马原', '毛中特', '史纲', '思修法基', '时政与真题'],
      },
      {
        title: '英语一',
        items: ['核心词汇', '长难句', '阅读理解', '新题型', '翻译', '写作'],
      },
      {
        title: '数学一',
        items: ['高数基础', '线代基础', '概率基础', '真题综合'],
      },
      {
        title: '408',
        items: ['数据结构', '计算机组成原理', '操作系统', '计算机网络', '真题与错题'],
      },
    ],
  },
  {
    kind: 'skill',
    label: '小目标 · 语言技能',
    icon: '💻',
    guessLabel: '猜你想选：学完 C++',
    title: '学完 C++',
    description:
      '从语法到现代 C++，再落到一个能跑的命令行项目；适合想把 C++ 真正用起来的同学。',
    targetDate: '2027-01-31',
    stages: [
      {
        title: '基础语法',
        items: ['环境与编译', '变量与类型', '控制流', '函数'],
      },
      {
        title: '面向对象',
        items: ['类与对象', '继承', '多态', 'RAII'],
      },
      {
        title: 'STL',
        items: ['vector/string', 'map/set', 'algorithm'],
      },
      {
        title: '现代 C++',
        items: ['智能指针', '移动语义', 'lambda'],
      },
      {
        title: '项目',
        items: ['命令行工具', 'CMake', '调试与测试'],
      },
    ],
  },
  {
    kind: 'reading',
    label: '阅读',
    icon: '📖',
    guessLabel: '猜你想选：读《地下室手记》',
    title: '读《地下室手记》',
    description:
      '178 页，按两个部分推进；记录页码、随手批注，读完写一篇自己的笔记。',
    targetDate: null,
    stages: [
      {
        title: '第一部分 · 地下室',
        items: ['第一章 地下室', '第二章 雨雪', '第三章 痛苦与自由'],
      },
      {
        title: '第二部分 · 湿雪',
        items: ['第四章 争论', '第五章 崩溃', '第六章 尾声'],
      },
    ],
    reading: { totalPages: 178, currentPage: 0 },
  },
  {
    kind: 'sprint',
    label: '考试冲刺',
    icon: '⏱️',
    guessLabel: '猜你想选：四级冲刺',
    title: '四级冲刺',
    description:
      '六周内按题型拆到每周，配合模考追踪分数；目标 500 分。',
    targetDate: '2026-12-12',
    stages: [
      {
        title: '词汇',
        items: ['高频词', '熟词僻义'],
      },
      {
        title: '听力',
        items: ['短篇新闻', '长对话', '听力篇章'],
      },
      {
        title: '阅读',
        items: ['选词填空', '长篇阅读', '仔细阅读'],
      },
      {
        title: '写作翻译',
        items: ['写作模板', '翻译练习'],
      },
    ],
    sprint: { targetScore: 500 },
  },
  {
    kind: 'course',
    label: '课程 / 公开课',
    icon: '🎓',
    guessLabel: '猜你想选：CS50',
    title: 'CS50',
    description:
      '哈佛 CS50 前六周：从 Scratch 到数据结构，每周看完课并完成对应练习。',
    targetDate: null,
    stages: [
      {
        title: 'Week 0 Scratch',
        items: ['完成 Scratch 项目', '理解事件与循环'],
      },
      {
        title: 'Week 1 C',
        items: ['编译并运行 hello.c', '条件与循环', 'CS50 库与调试'],
      },
      {
        title: 'Week 2 Arrays',
        items: ['数组与字符串', '命令行参数', '密码学小练习'],
      },
      {
        title: 'Week 3 Algorithms',
        items: ['线性查找与二分查找', '冒泡 / 选择 / 插入排序', '递归与归并排序'],
      },
      {
        title: 'Week 4 Memory',
        items: ['指针与内存', '动态分配与 valgrind', '文件 I/O'],
      },
      {
        title: 'Week 5 Data Structures',
        items: ['链表', '哈希表', 'Trie'],
      },
    ],
  },
];

export function getFrameworkExample(
  kind: LearningGoalKind,
): LearningFrameworkExample | undefined {
  return LEARNING_FRAMEWORK_EXAMPLES.find((example) => example.kind === kind);
}

export function createGoalFromFramework(
  example: LearningFrameworkExample,
  now: Date = new Date(),
): LearningGoal | null {
  const goal = createLearningGoal(
    {
      title: example.title,
      description: example.description,
      targetDate: example.targetDate ?? null,
      kind: example.kind,
      ...(example.reading ? { readingTotalPages: example.reading.totalPages } : {}),
      ...(example.sprint ? { sprintTargetScore: example.sprint.targetScore } : {}),
    },
    now,
  );
  if (!goal) {
    return null;
  }
  const next = applyLearningPlan(
    goal,
    { summary: '', stages: example.stages },
    'replace',
    now,
  );
  if (example.reading && next.reading) {
    next.reading = {
      ...next.reading,
      currentPage: Math.max(
        0,
        Math.min(next.reading.totalPages, Math.round(example.reading.currentPage)),
      ),
    };
  }
  return next;
}