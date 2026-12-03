// vrg-link: the session's line to the Vezérlőmező board (Vezerlomezo/serve.js, 127.0.0.1:8820).
//
//   sensor  — posts the session's start (cwd, model, the launch ticket), each prompt (first 160 characters), each main-loop
//             turn's start and end, and each tool call (whether something beneath refused it, e.g. vrg-guard); a ping
//             every 5 s keeps the board's card live
//   ticket  — a session the board launched carries VRG_TICKET; at the start the mod fetches that ticket's prompt from the
//             board (once) and submits it, so the prompt never travels on a command line
//   andon   — every answer from the board may carry a stop: the running main-loop turn is aborted ($.turn.abort) and the
//             board's note is shown as a toast
//
// Nothing here blocks the session: every report is fire-and-forget with a short timeout, and a board that is not running
// costs one failed loopback request per ping.

import type { EngineInterface, Register } from 'claude-code'

const settings = { boardUrl: 'http://127.0.0.1:8820' }
const state = { session: '', turn: '', started: false }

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
    const t = JSON.parse(r.text) as { ok?: boolean; text?: string; title?: string; hu?: string }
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

  on('session.start', async ($, e, next) => {
    const r = await next(e)
    void start($, e.cwd)
    return r
  })

  on('prompt.submit', async ($, e, next) => {
    const r = await next(e)
    void report($, { kind: 'prompt', text: e.text.slice(0, 160) })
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

  // fire-and-forget: the call's result goes back unchanged; a refusal from beneath (vrg-guard) is counted on the board
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    void report($, { kind: 'tool', tool: e.tool, denied: 'deny' in r && r.deny !== undefined })
    return r
  }).catch(($, e, next) => next(e))
}
