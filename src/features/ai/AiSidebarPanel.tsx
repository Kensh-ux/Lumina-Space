import styles from './AiSidebarPanel.module.css';

export default function AiSidebarPanel() {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <p className={styles.title}>全局 AI 助手</p>
        <p className={styles.hint}>读任务进度，陪你决定下一步</p>
      </div>

      <ul className={styles.featureList}>
        <li>
          <span aria-hidden="true">✦</span>
          <div>
            <strong>带上下文聊天</strong>
            <p>自动读取长期任务、阶段进度、今日待办和专注记录。</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">🖼️</span>
          <div>
            <strong>图片与 Markdown</strong>
            <p>贴一张题目或笔记截图；回复支持表格、代码块和列表。</p>
          </div>
        </li>
        <li>
          <span aria-hidden="true">🧩</span>
          <div>
            <strong>生成学习框架</strong>
            <p>选中一个已有任务，生成后选择合并或替换。</p>
          </div>
        </li>
      </ul>

      <section className={styles.noteBox}>
        <h3>保存在本机</h3>
        <p>会话、图片和接口密钥都只存进浏览器 localStorage，不随导出上传。</p>
      </section>

      <p className={styles.footnote}>在右侧对话页右上角完成接口设置。</p>
    </div>
  );
}
