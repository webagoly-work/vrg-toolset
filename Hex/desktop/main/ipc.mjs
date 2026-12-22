// ipc.mjs: the calls the shell page may make. Each has a name, a check for its one argument and a handler; the sender must be the
// shell page itself in the top frame. An answer is always { ok: true, value } or { ok: false, code }.
export function createIpc({ ipcMain, shellPage, log }) {
  const fromShell = e => {
    const f = e.senderFrame;
    return !!f && f.parent === null && f.url.split('#')[0] === shellPage;
  };
  const names = new Set();
  function on(name, check, run) {
    if (names.has(name)) throw new Error('two handlers for ' + name);
    names.add(name);
    ipcMain.handle('hex:' + name, async (event, arg) => {
      let good = false;
      try { good = fromShell(event) && check(arg) === true; } catch { /* stays false */ }
      if (!good) { log('refused', name); return { ok: false, code: 'bad-request' }; }
      try { const v = await run(arg); return { ok: true, value: v === undefined ? null : v }; }
      catch (e) {
        const known = typeof e.code === 'string';
        log('failed', name, known ? e.code : e.stack);
        return { ok: false, code: known ? e.code : 'error' };
      }
    });
  }
  return { on, names };
}
