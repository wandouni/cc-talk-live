# cc-talk-live

将本地 Claude CLI 的对话记录可视化为 Web 界面，风格对标 claude.ai，聚焦内容本身。

![screenshot](./screenshot.png)

## 功能

- 左侧边栏列出所有本地项目及会话，附时间戳和首条消息预览
- 助手回复完整渲染 Markdown，支持代码高亮
- 连续的工具调用（Bash、Read、Write 等）自动合并为可折叠的「过程块」，不干扰阅读
- Thinking 内容默认折叠
- 顶部标题栏固定，消息区独立滚动

## 使用

```bash
npm install
npm run dev
```

打开 http://localhost:5173

## 数据来源

读取 `~/.claude/projects/` 下的 `.jsonl` 会话文件，只读，不修改任何数据。

## 技术栈

- React + TypeScript + Vite
- Express（本地后端，端口 3001）
- react-markdown + rehype-highlight
