// vrg-link: the session's line to the Vezérlőmező board (Vezerlomezo/serve.js, 127.0.0.1:8820).
//
//   sensor  — posts the session's start (cwd, model, the launch ticket), each prompt (first 160 characters), each main-loop
//             turn's start and end, and each tool call (whether something beneath refused it, e.g. vrg-guard); a ping
//             every 5 s keeps the board's card live
//   ticket  — a session the board launched carries VRG_TICKET; at the start the mod fetches that ticket's prompt from the
//             board (once) and submits it, so the prompt never travels on a command line
//   stack   — a ticket may carry the request's VRG Stack anchors (Vezérlőmező E14); they are added to the session's system
//             prompt as one session-scoped section (prompt.compose), so the session starts where the Stack says the work lives
//   andon   — every answer from the board may carry a stop: the running main-loop turn is aborted ($.turn.abort) and the
//             board's note is shown as a toast
//
// Blocks (blocks.json): prompt-text, tools and stack can be switched off per launch pack (option `off`); sensor, ticket, andon cannot.
//
// Nothing here blocks the session: every report is fire-and-forget with a short timeout, and a board that is not running
// costs one failed loopback request per ping.

import type { EngineInterface, Register } from 'claude-code'

// The mod's blocks (blocks.json, vrg-modkit-blocks v1): a launch pack or profile can switch the unlocked ones off (option `off`, a
// comma list; the Vezérlőmező passes it). The sensor, the ticket and the andon stay on: the board's card, its launches and its
// stop depend on them.
export const BLOCK_IDS = ['sensor', 'ticket', 'andon', 'prompt-text', 'tools', 'stack'] as const
export type BlockId = (typeof BLOCK_IDS)[number]
export const LOCKED: ReadonlySet<string> = new Set(['sensor', 'ticket', 'andon'])
export const offBlocks = (raw: unknown): Set<BlockId> =>
  new Set(
    String(raw ?? '')
      .split(/[\s,;]+/)
      .filter((id): id is BlockId => (BLOCK_IDS as readonly string[]).includes(id) && !LOCKED.has(id)),
  )

const settings = { boardUrl: 'http://127.0.0.1:8820', off: new Set<BlockId>() }
const isOn = (id: BlockId): boolean => !settings.off.has(id)
const state = { session: '', turn: '', started: false, stack: '' }

/** The ticket's Stack text, as the board wrote it: a string, at most 6000 characters, else nothing. */
export const stackText = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 6000).trim() : '')

type Answer = { ok?: boolean; stop?: boolean; note?: string | null }

/** The board is loopback only: anything else in the setting falls back to the default. */
export const boardOf = (url: unknown): string => {
  const u = String(url ?? '').replace(/\/+$/, '')
  return /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{2,5}$/.test(u) ? u : 'http://127.0.0.1:8820'
}

async function report($: EngineInterface, body: Record<string, unknown>): Promise<void> {
  if (!state.session) return
  let answer: Answer = {}
  try {
    const r = await $.http.fetch(settings.boardUrl + '/api/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session: state.session, ...body }),
      timeoutMs: 1500,
    })
    if (!r.ok) return
    answer = JSON.parse(r.text) as Answer
  } catch {
    return
  }
  await obey($, answer)
}

function say($: EngineInterface, text: string): void {
  try {
    $.ui.toast(text)
  } catch {
    // no surface to show it on
  }
}

async function obey($: EngineInterface, a: Answer): Promise<void> {
  if (a.note) say($, 'Vezérlőmező: ' + a.note)
  if (a.stop && state.turn) {
    const turnId = state.turn
    state.turn = ''
    await $.turn.abort({ turnId }).catch(() => undefined)
  }
}

async function takeTicket($: EngineInterface): Promise<string> {
  const id = (await $.env.get('VRG_TICKET').catch(() => undefined)) ?? ''
  if (!/^\d{8}-\d{6}-[a-z0-9]{4}$/.test(id)) return ''
  await $.env.set('VRG_TICKET', undefined).catch(() => undefined)   // a claude started from this one does not inherit it
  try {
    const r = await $.http.fetch(settings.boardUrl + '/api/ticket?id=' + id, { timeoutMs: 3000 })
    const t = JSON.parse(r.text) as { ok?: boolean; text?: string; title?: string; hu?: string; stack?: unknown }
    state.stack = t.ok ? stackText(t.stack) : ''
    if (t.ok && t.text) {
      void $.prompt.submit({ text: t.text })
      say($, 'Vezérlőmező: a(z) „' + (t.title ?? id) + '” csomag promptja beküldve.')
    } else if (t.hu) {
      say($, 'Vezérlőmező: ' + t.hu)
    }
  } catch {
    say($, 'Vezérlőmező: a jegy promptja nem érhető el; a vágólapon van.')
  }
  return id
}

async function start($: EngineInterface, cwd: string): Promise<void> {
  if (state.started) return
  state.started = true
  state.session = await $.session.id()
  const model = await $.session.model().catch(() => '')
  const ticket = await takeTicket($)
  await report($, { kind: 'start', cwd, model, ticket })
  $.clock.every(5000, () => void report($, { kind: 'ping' }))
}

export const register: Register = (on, options) => {
  settings.boardUrl = boardOf(options.boardUrl)
  settings.off = offBlocks(options.off)

  on('session.start', async ($, e, next) => {
    const r = await next(e)
    void start($, e.cwd)
    return r
  })

  on('prompt.submit', async ($, e, next) => {
    const r = await next(e)
    void report($, { kind: 'prompt', text: isOn('prompt-text') ? e.text.slice(0, 160) : '' })
    return r
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      state.turn = e.turnId
      void report($, { kind: 'turn-start', turn: e.turnId })
    }
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      state.turn = ''
      void report($, { kind: 'turn-end', reason: e.reason })
    }
    return r
  })

  // E14: the launch ticket's Stack anchors, as one section after the engine's own (session side of the cache boundary)
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    if (!state.stack || !isOn('stack')) return r
    return { sections: [...r.sections.filter(s => s.id !== 'vrg-link:stack'), { id: 'vrg-link:stack', text: state.stack, scope: 'session' as const }] }
  }).catch(($, e, next) => next(e))

  // fire-and-forget: the call's result goes back unchanged; a refusal from beneath (vrg-guard) is counted on the board
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    if (isOn('tools')) void report($, { kind: 'tool', tool: e.tool, denied: 'deny' in r && r.deny !== undefined })
    return r
  }).catch(($, e, next) => next(e))
}
