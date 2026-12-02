/**
 * Workspace summary — a left-sidebar panel for the DSH Web client.
 *
 * It lists the sessions of one workspace and condenses each session's recent
 * conversation log into a small, reviewable digest. Everything is extracted
 * locally from the Session event window; no model request is made.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { DigestPage, type DigestPageInjected } from './DigestPage.js'
import { stopBuild, stopLoadAll } from './build.js'
import { PanelIcon } from './PanelIcon.js'
import { readAllSessionDigest, readSessionDigest } from './extract.js'
import { NS, en, zh } from './locales.js'
import { acquireDigestStyle } from './style-lifecycle.js'

const PANEL_ID = 'workspace-context-digest'

export const inject = ['slots', 'locale', 'sessions', 'uiWorkspace'] as const

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'workspace-context-digest: dictionaries')
  ctx.effect(() => acquireDigestStyle(), 'workspace-context-digest: stylesheet')
  ctx.effect(() => () => { stopBuild(); stopLoadAll() }, 'workspace-context-digest: build lifetime')
  const t = ctx.locale.bind(NS)

  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    locale: NS,
    inject: (): DigestPageInjected => ({
      readSession: (sessionId, cwd, signal, older) => readSessionDigest(ctx, sessionId, cwd, signal, older),
      readAllSession: (sessionId, cwd, signal, onPage) => readAllSessionDigest(ctx, sessionId, cwd, signal, onPage),
      openSession: (sessionId) => { ctx.uiWorkspace.openSession(sessionId) },
      startSession: (workspaceId, options) => { ctx.uiWorkspace.startSession(workspaceId, options) },
      newSession: (workspaceId) => { ctx.uiWorkspace.startSession(workspaceId) },
      refreshProjections: (sessionId) => ctx.sessions.refreshProjections(sessionId),
      getLocale: () => ctx.locale.getSnapshot().active,
    }),
  }, DigestPage))

  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 20,
    locale: NS,
    label: () => t('panel'),
  }, PanelIcon))
}
