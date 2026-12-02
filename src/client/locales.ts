/** UI dictionaries and the translation shape used by the panel. */
import type {} from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'workspaceContextDigest' as const

const en = {
  panel: 'Context digest',
  title: 'Workspace context digest',
  intro: 'Read the sessions in a workspace and condense each conversation into one reviewable page. Extraction runs locally from session logs; no model request is sent.',
  workspace: 'Workspace',
  loading: 'Loading workspaces…',
  noWorkspaces: 'No workspaces yet. Add one from the left sidebar first.',
  noSessions: 'This workspace has no sessions yet.',
  newSession: 'New session',
  generate: 'Build digest',
  rebuild: 'Rebuild',
  stop: 'Stop',
  reading: 'Reading {done} / {total}',
  readingOne: 'Reading…',
  notBuilt: 'Not built yet.',
  readOne: 'Read session',
  retry: 'Retry',
  sessions: 'Sessions',
  running: 'Running',
  waiting: 'Waiting for you',
  tools: 'Tool calls',
  files: 'Files',
  lastActivity: 'Last activity',
  localNote: 'Extracted locally from {done} of {total} sessions; no model request.',
  hiddenArchived: 'Archived sessions hidden: {n}',
  loadMore: 'Read {n} more',
  partial: 'Only the most recent events were read.',
  latestRequest: 'Latest request',
  latestResult: 'Latest result',
  messageCount: '{user} user · {assistant} assistant',
  updated: 'Updated {time}',
  open: 'Open session',
  openNew: 'Open in new session',
  copy: 'Copy Markdown',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  needDigest: 'Build the digest first.',
  stopped: 'Stopped after {done} of {total} sessions.',
  prebuildHint: '{n} sessions are not read yet. Build the digest to read them in order, or read one session from its card.',
  failed: 'Could not read this session: {message}',
  emptyDigest: 'No readable messages in the loaded events.',
  newActivity: 'New activity',
  carryPrompt: 'Here is a locally extracted digest of every session in this workspace. Fill the gaps and inconsistencies, then rewrite it as one clear summary of what the workspace is about and where work stands.\n\n{digest}',
  markdownTitle: 'Workspace context digest: {workspace}',
  markdownPath: 'Directory',
  markdownTime: 'Generated',
  markdownSessions: 'Sessions',
} as const

export type LocaleKey = keyof typeof en

const zh: Record<LocaleKey, string> = {
  panel: '上下文总结',
  title: '工作区上下文总结',
  intro: '读取一个工作区里的会话，把每个会话的上下文压缩成一页可复查的摘要。内容在浏览器内从会话日志本地提取，不会发送模型请求。',
  workspace: '工作区',
  loading: '正在加载工作区…',
  noWorkspaces: '还没有工作区，请先在左侧栏添加一个工作区。',
  noSessions: '这个工作区还没有会话。',
  newSession: '新建会话',
  generate: '生成总结',
  rebuild: '重新生成',
  stop: '停止',
  reading: '正在读取 {done} / {total}',
  readingOne: '正在读取…',
  notBuilt: '尚未生成。',
  readOne: '读取这个会话',
  retry: '重试',
  sessions: '会话',
  running: '运行中',
  waiting: '等待你回复',
  tools: '工具调用',
  files: '涉及文件',
  lastActivity: '最近活动',
  localNote: '本地提取自 {done}/{total} 个会话，不调用模型。',
  hiddenArchived: '已隐藏归档会话：{n} 个',
  loadMore: '再读取 {n} 个',
  partial: '只读取了最近的一部分事件。',
  latestRequest: '最近需求',
  latestResult: '最近进展',
  messageCount: '{user} 条用户 · {assistant} 条助手',
  updated: '更新于 {time}',
  open: '打开会话',
  openNew: '带到新会话',
  copy: '复制 Markdown',
  copied: '已复制',
  copyFailed: '复制失败',
  needDigest: '请先生成总结。',
  stopped: '已停止：读取了 {done}/{total} 个会话。',
  prebuildHint: '还有 {n} 个会话未读取。生成总结会按顺序读取它们，也可以在卡片上单独读取一个会话。',
  failed: '读取这个会话失败：{message}',
  emptyDigest: '读到的内容里没有可展示的消息。',
  newActivity: '有新活动',
  carryPrompt: '下面是从这个工作区所有会话里本地提取的上下文摘要。请补全缺口、纠正不一致，然后把它重写成一份清晰的总结，说明这个工作区在做什么、目前进展到哪里。\n\n{digest}',
  markdownTitle: '工作区上下文总结：{workspace}',
  markdownPath: '目录',
  markdownTime: '生成时间',
  markdownSessions: '会话数',
}

/** Translate function shared by the page and the Markdown builder. */
export type Translate = (key: LocaleKey, params?: Record<string, unknown>) => string

export { en, zh }

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    workspaceContextDigest: LocaleKey
  }
}
