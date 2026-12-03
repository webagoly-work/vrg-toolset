import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

type Post = Record<string, unknown>

// The engine's side: a session, a board on loopback that records each report and answers from `answers`, a clock that
// moves only when told, and an environment with the launch ticket.
function engine(on: On, env: Record<string, string>, answers: Post[] = []) {
  const posts: Post[] = []
  const aborted: string[] = []
  const submitted: string[] = []
  const urls: string[] = []
  const envSets: string[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'sess-123456' }))
  on('session.model', () => ({ value: 'opus' }))
  on('ui.toast', () => ({ value: undefined }))
  on('turn.abort', (_, e) => { aborted.push(e.turnId); return { value: undefined } })
  on('prompt.submit', (_, e) => { submitted.push(e.text); return { text: e.text } })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('env.set', (_, e) => { envSets.push(e.name + '=' + (e.value ?? '')); return { value: { ok: true } } as never })
  on('http.fetch', (_, e) => {
    urls.push(e.url)
    if (e.url.includes('/api/ticket?id=')) {
      return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ ok: true, title: 'GO MOBILE', text: 'GO MOBILE: folytasd' }) } }
    }
    posts.push(JSON.parse(String(e.init?.body ?? '{}')) as Post)
    const a = answers.shift() ?? { ok: true }
    return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify(a) } }
  })
  mock.env(on, env)
  const clock = mock.clock(on)
  return { posts, aborted, submitted, urls, envSets, clock }
}

test('a launched session claims its ticket once, submits the prompt and reports its start', async ($, on) => {
  const w = engine(on, { VRG_TICKET: '20261203-214005-abcd' })
  await $.session.start({ cwd: 'H:/VRG/Full/Planner_VRG_U100', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  expect(w.urls.filter(u => u.includes('/api/ticket?id=20261203-214005-abcd'))).toHaveLength(1)
  expect(w.submitted).toContain('GO MOBILE: folytasd')
  const start = w.posts.find(p => p.kind === 'start')
  expect(start).toMatchObject({ session: 'sess-123456', ticket: '20261203-214005-abcd', model: 'opus' })
  expect(w.envSets).toEqual(['VRG_TICKET='])
})

test('a session without a ticket fetches nothing but reports and pings every 5 s', async ($, on) => {
  const w = engine(on, {})
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  expect(w.urls.some(u => u.includes('/api/ticket'))).toBe(false)
  await w.clock.advance(10000)
  expect(w.posts.filter(p => p.kind === 'ping').length).toBeGreaterThanOrEqual(2)
})

test('the andon: a stop in the board answer aborts the running main-loop turn', async ($, on) => {
  const w = engine(on, {}, [{ ok: true }, { ok: true }, { ok: true, stop: true, note: 'Állj' }])
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  await $.turn.start({ text: 'szia', turnId: 't-41' } as never)
  await w.clock.advance(5000)
  expect(w.aborted).toEqual(['t-41'])
})

test('a subagent turn is not reported and cannot be aborted from the board', async ($, on) => {
  const w = engine(on, {}, [{ ok: true }, { ok: true, stop: true }])
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  await $.turn.start({ text: 'al', turnId: 'sub-1', agentId: 'a1' } as never)
  await w.clock.advance(5000)
  expect(w.posts.some(p => p.kind === 'turn-start')).toBe(false)
  expect(w.aborted).toEqual([])
})

test('a board URL off loopback falls back to the default', { options: { boardUrl: 'http://evil.example:8820' } }, async ($, on) => {
  const w = engine(on, {})
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  expect(w.urls.every(u => u.startsWith('http://127.0.0.1:8820/'))).toBe(true)
})
