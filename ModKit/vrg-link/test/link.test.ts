import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

type Post = Record<string, unknown>

// the whole input of a prompt.compose, as the engine would pass it
const COMPOSE = { model: 'claude-opus-5-5', promptModel: 'claude-opus-5-5', surfaces: ['terminal'], tools: ['Read'], outputStyle: null, traits: [] } as never

// The engine's side: a session, a board on loopback that records each report and answers from `answers`, a clock that
// moves only when told, and an environment with the launch ticket.
function engine(on: On, env: Record<string, string>, answers: Post[] = [], ticket: Post = { ok: true, title: 'GO MOBILE', text: 'GO MOBILE: folytasd' }) {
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
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude Code.', scope: 'shared' as const }] }))
  on('env.set', (_, e) => { envSets.push(e.name + '=' + (e.value ?? '')); return { value: { ok: true } } as never })
  on('http.fetch', (_, e) => {
    urls.push(e.url)
    if (e.url.includes('/api/ticket?id=')) {
      return { value: { status: 200, ok: true, headers: {}, text: JSON.stringify(ticket) } }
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

test('E14: a ticket with Stack anchors adds one session section to the system prompt', async ($, on) => {
  const text = '# VRG Stack anchors for this task\n- F:mobile — VRG Mobile (Android app)'
  const w = engine(on, { VRG_TICKET: '20261203-214005-abcd' }, [], { ok: true, title: 'GO MOBILE', text: 'GO MOBILE: folytasd', stack: text })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  const r = await $.prompt.compose(COMPOSE)
  expect(r.sections.map(s => s.id)).toEqual(['intro', 'vrg-link:stack'])
  expect(r.sections[1]).toMatchObject({ scope: 'session', text })
})

test('E14: without a ticket, or a ticket without anchors, the system prompt is left alone', async ($, on) => {
  const w = engine(on, { VRG_TICKET: '20261203-214005-abcd' })
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  expect((await $.prompt.compose(COMPOSE)).sections.map(s => s.id)).toEqual(['intro'])
})

// Vezérlőmező P9: the mod's blocks (blocks.json). An unlocked block switched off through the option `off`; locked ones ignore it.
test('blocks: prompt-text, tools and stack off; the sensor and the andon stay on', { options: { off: 'prompt-text,tools,stack,andon,sensor' } }, async ($, on) => {
  const text = '# VRG Stack anchors for this task\n- F:mobile'
  const w = engine(on, { VRG_TICKET: '20261203-214005-abcd' }, [], { ok: true, title: 'GO MOBILE', text: 'GO MOBILE: folytasd', stack: text })
  on('tool.call', () => ({ result: { ok: true } }) as never)
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  await $.prompt.submit({ text: 'titkos ügyfélnév a promptban' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/x/a.txt' } as never)
  await w.clock.advance(5000)
  const prompt = w.posts.find(p => p.kind === 'prompt')
  expect(prompt).toMatchObject({ text: '' })
  expect(w.posts.some(p => p.kind === 'tool')).toBe(false)
  expect((await $.prompt.compose(COMPOSE)).sections.map(s => s.id)).toEqual(['intro'])
  expect(w.posts.some(p => p.kind === 'start')).toBe(true)
  expect(w.posts.some(p => p.kind === 'ping')).toBe(true)
})

test('blocks: with nothing off the prompt text and the tool calls go to the board', async ($, on) => {
  const w = engine(on, {})
  on('tool.call', () => ({ result: { ok: true } }) as never)
  await $.session.start({ cwd: '/x', surface: 'terminal', isInteractive: true })
  await w.clock.advance(0)
  await $.prompt.submit({ text: 'GO MOBILE folytasd' } as never)
  await $.tool.call({ tool: 'Read', file_path: '/x/a.txt' } as never)
  await w.clock.advance(0)
  expect(w.posts.find(p => p.kind === 'prompt')).toMatchObject({ text: 'GO MOBILE folytasd' })
  expect(w.posts.find(p => p.kind === 'tool')).toMatchObject({ tool: 'Read', denied: false })
})
