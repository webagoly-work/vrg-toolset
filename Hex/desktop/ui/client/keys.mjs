// keys.mjs: the shell's shortcuts. The shell page listens for them itself; in a feature the client does and passes them on, so they
// work wherever the focus is. A feature cannot use these two for something else.
const KEYS = { k: 'palette', ',': 'settings' };

export function listenKeys(run) {
  addEventListener('keydown', e => {
    if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
    const name = Object.hasOwn(KEYS, e.key.toLowerCase()) && KEYS[e.key.toLowerCase()];
    if (!name) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) run(name);
  }, true);
}
