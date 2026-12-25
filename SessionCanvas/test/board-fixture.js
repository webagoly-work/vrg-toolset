'use strict';
/* A made-up Dev Night on disk for the board's tests: one Tower, three devlines, a fork, subagents (one nested, one failed), a
   helper in a client folder, a remote partner and a running monitor. Every free text carries a marker from SECRETS, so a test can
   look for them in what the server sends. Nothing here comes from a real transcript. */
const fs = require('fs'), path = require('path');
const uid = (n) => `${String(n).padStart(8, '0')}-1111-4222-8333-444444444444`;
const ID = { tower: uid(1), amber: uid(2), birch: uid(3), fork: uid(5), helper: uid(6), gone: uid(7) };
const SECRETS = ['SECRETPROMPT', 'SECRETANSWER', 'SECRETBODY', 'SECRETDESC', 'SECRETFILE', 'SECRETLOG', 'SECRETTITLE', 'SECRETCLIENT', 'SECRETCMD', 'SECRETPARTNER',
  'titok.ugyfel@example.com', '+36 30 555 0199', 'sk-ant-FAKEFAKEFAKEFAKE'];

function make(dir, now) {
  const T = (min) => new Date(now + min * 60000).toISOString();
  const cfg = path.join(dir, 'cfg'), dn = path.join(dir, 'dn'), repo = path.join(dir, 'work', 'planner-repo');
  const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return f; };
  fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  const tree = (c) => path.join(repo, '.claude', 'worktrees', c);
  const files = {};
  const session = (id, folder, cwd, build, sub) => {
    let n = 0; const out = [];
    const L = (o, min) => out.push(JSON.stringify(Object.assign({ uuid: id.slice(0, 8) + '-' + (sub || '') + (++n), sessionId: id, cwd, timestamp: T(min) }, o)));
    build({
      L, user: (min, text, x) => L(Object.assign({ type: 'user', origin: { kind: 'human' }, message: { role: 'user', content: text } }, x), min),
      say: (min, stop) => L({ type: 'assistant', message: { id: 'm' + n, role: 'assistant', stop_reason: stop || 'end_turn', content: [{ type: 'text', text: 'SECRETANSWER' }] } }, min),
      use: (min, tid, name, input) => L({ type: 'assistant', message: { id: 'm' + n, role: 'assistant', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: tid, name, input }] } }, min),
      res: (min, tid, x, err) => L(Object.assign({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tid, is_error: !!err, content: 'SECRETANSWER' }] } }, x), min),
    });
    const f = path.join(cfg, 'projects', folder, sub ? path.join(id, 'subagents', sub + '.jsonl') : id + '.jsonl');
    w(f, out.join('\n') + '\n'); files[sub || id] = f; return f;
  };

  session(ID.tower, 'p-main', repo, (s) => {
    s.L({ type: 'custom-title', customTitle: 'Tower (orchestration)' }, -200);
    s.user(-200, 'SECRETPROMPT titok.ugyfel@example.com');
    s.use(-150, 'tu_msg1', 'SendMessage', { to: 'Amber (alpha teszt)', message: 'SECRETBODY' }); s.res(-149.9, 'tu_msg1');
    s.use(-140, 'tu_msg2', 'SendMessage', { to: 'SECRETPARTNER laptop', message: 'SECRETBODY' }); s.res(-139.9, 'tu_msg2');
    s.use(-130, 'tu_msg3', 'SendMessage', { to: 'Birch', message: 'SECRETBODY' }); s.res(-129.9, 'tu_msg3', {}, true); // refused: no edge
    s.user(-100, '<cross-session-message from="Amber (alpha teszt)">SECRETBODY</cross-session-message>', { origin: { kind: 'peer' } });
    s.say(-1);
  });
  session(ID.amber, 'p-amber', tree('amber'), (s) => {
    s.L({ type: 'custom-title', customTitle: 'Amber (alpha teszt)' }, -180);
    s.user(-180, 'SECRETPROMPT');
    s.user(-149.8, '<cross-session-message from="Tower (orchestration)">SECRETBODY</cross-session-message>', { origin: { kind: 'peer' } });
    s.use(-120, 'tu_ag1', 'Agent', { subagent_type: 'Explore', description: 'SECRETDESC', prompt: 'SECRETPROMPT', name: 'scout' });
    s.res(-119.9, 'tu_ag1', { toolUseResult: { agentId: 'aa1', status: 'async_launched' } });
    s.use(-118, 'tu_ag2', 'Agent', { subagent_type: 'felix', description: 'SECRETDESC', prompt: 'SECRETPROMPT' });
    s.res(-110, 'tu_ag2', { toolUseResult: { agentId: 'aa2', status: 'completed' } }, true);
    s.use(-105, 'tu_msg4', 'SendMessage', { to: 'scout', message: 'SECRETBODY' }); s.res(-104.9, 'tu_msg4');
    s.use(-100.1, 'tu_msg5', 'SendMessage', { to: 'Tower (orchestration)', message: 'SECRETBODY' }); s.res(-100, 'tu_msg5');
    s.user(-90, '<task-notification><task-id>aa1</task-id><tool-use-id>tu_ag1</tool-use-id><status>completed</status><summary>SECRETDESC</summary></task-notification>', { origin: { kind: 'task-notification' } });
    s.use(-5, 'tu_mon', 'Monitor', { command: 'SECRETCMD', description: 'SECRETDESC' }); s.res(-4.9, 'tu_mon', { toolUseResult: { taskId: 'mon1' } });
    s.use(-0.5, 'tu_run', 'Bash', { command: 'SECRETCMD' });
  });
  session(ID.amber, 'p-amber', tree('amber'), (s) => {
    s.user(-119.8, 'SECRETPROMPT', { isSidechain: true, agentId: 'aa1' });
    s.use(-115, 'tu_n1', 'Agent', { subagent_type: 'teddy', prompt: 'SECRETPROMPT' }); s.res(-112, 'tu_n1', { toolUseResult: { agentId: 'aa3', status: 'completed' } });
    s.say(-91);
  }, 'agent-aa1');
  session(ID.amber, 'p-amber', tree('amber'), (s) => { s.user(-117.9, 'SECRETPROMPT', { isSidechain: true, agentId: 'aa2' }); s.say(-110.1); }, 'agent-aa2');
  session(ID.amber, 'p-amber', tree('amber'), (s) => { s.user(-114.9, 'SECRETPROMPT', { isSidechain: true, agentId: 'aa3' }); s.say(-112.1); }, 'agent-aa3');
  session(ID.birch, 'p-birch', tree('birch'), (s) => { s.user(-170, 'SECRETPROMPT'); s.say(-60); });
  session(ID.fork, 'p-amber', tree('amber'), (s) => { s.user(-180, 'SECRETPROMPT', { forkedFrom: { sessionId: ID.amber, messageUuid: 'x' } }); s.say(-40); });
  session(ID.helper, 'p-job', path.join(dir, 'work', 'jobs', 'SECRETCLIENT Bt'), (s) => { s.L({ type: 'custom-title', customTitle: 'SECRETTITLE ajanlat' }, -80); s.user(-80, 'SECRETPROMPT'); s.say(-70); });

  const night = new Date(now - 200 * 60000).toISOString().slice(0, 10), st = path.join(dn, 'state', night);
  const dl = (code, tags, sess, min, x) => Object.assign({ code, tags, repo: 'planner', branch: 'dn/' + code.toLowerCase(), base: 'main', worktree: tree(code.toLowerCase()), session: sess,
    quadrant: 'UR', cascade: 0, machine: 'PC', status: 'active', created: T(min), state: path.join(st, code), task: 'SECRETPROMPT' }, x);
  w(path.join(st, 'devlines.json'), '\ufeff' + JSON.stringify([dl('Amber', 'alpha teszt', ID.amber, -181), dl('Birch', 'béta', ID.birch, -171),
    dl('Cedar', 'titok.ugyfel@example.com', ID.gone, -160, { machine: 'LAPTOP-X' })], null, 2));
  w(path.join(st, 'Amber', 'log.md'), '# log\n- 20:10 B0 kész SECRETLOG\n- 20:40 B1 kész\nDECIDED: SECRETLOG\nBLOCKED: SECRETCMD\n- B2 fut\n');
  w(path.join(st, 'Birch', 'log.md'), '# log\nB1 kész\nDEVLINE DONE\n'); w(path.join(st, 'Birch', 'report.md'), 'SECRETLOG');
  w(path.join(st, 'Birch', 'archive.json'), JSON.stringify({ format: 'dn-archive', version: 1, code: 'Birch', head: 'SECRETFILE' }));
  w(path.join(cfg, 'sessions', '111.json'), JSON.stringify({ pid: 111, sessionId: ID.amber, status: 'SECRETLOG' }));
  w(path.join(cfg, 'sessions', '222.json'), JSON.stringify({ pid: 222, sessionId: ID.tower }));
  w(path.join(cfg, 'sessions', '333.json'), JSON.stringify({ pid: 333, sessionId: ID.birch }));
  // file times as a real run would leave them
  const touch = (k, min) => { const d = new Date(now + min * 60000); fs.utimesSync(files[k], d, d); };
  touch(ID.tower, -1); touch(ID.amber, -0.5); touch(ID.birch, -60); touch(ID.fork, -40); touch(ID.helper, -70);
  touch('agent-aa1', -91); touch('agent-aa2', -110); touch('agent-aa3', -112);
  return { cfg, dn, repo, files, night, alive: (pid) => pid === 111 || pid === 222 };
}
module.exports = { make, ID, SECRETS };
