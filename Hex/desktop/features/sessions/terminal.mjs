// terminal.mjs: the terminal of one session HEX has started. The process lives in the connector; this only shows it and passes on the keys.
// Two copies (desktop and phone view) may show one terminal, but it has one size: the copy that was used last decides it.
import { Terminal } from './third-party/xterm/xterm.mjs';
import { FitAddon } from './third-party/xterm/addon-fit.mjs';

// answers a terminal gives by itself (position, kind, colour): they come from every copy and at every replay, so they are never sent
const AUTOMATIC = /^\x1b(\[[?>]?[\d;]*[cnR]|\]|P)/;
const theme = t => ({
  background: t['--hx-sunk'], foreground: t['--hx-ink'], cursor: t['--hx-live'], cursorAccent: t['--hx-sunk'], selectionBackground: t['--hx-line'],
  black: t['--hx-bg'], red: t['--hx-stop'], green: t['--hx-pass'], yellow: t['--hx-ask'], blue: t['--hx-run'], magenta: t['--hx-dim'], cyan: t['--hx-live'], white: t['--hx-ink'],
  brightBlack: t['--hx-faint'], brightRed: t['--hx-stop'], brightGreen: t['--hx-pass'], brightYellow: t['--hx-ask'], brightBlue: t['--hx-run'], brightMagenta: t['--hx-dim'], brightCyan: t['--hx-live'], brightWhite: t['--hx-ink'],
});

export function createTerminal({ box, call, onError, claims }) {
  let id = null, term = null, fit = null, seq = 0, early = null, mute = false, lead = false, look = {}, sending = Promise.resolve(), open = 0;
  const send = data => { const to = id; sending = sending.then(() => call('input', { id: to, data })).catch(onError); };   // one after the other, so letters keep their order

  function size() {
    if (!term || !lead || !box.clientWidth || !box.clientHeight) return;
    const d = fit.proposeDimensions();
    if (!d || !(d.cols >= 20) || !(d.rows >= 5) || (d.cols === term.cols && d.rows === term.rows)) return;
    term.resize(d.cols, d.rows);
    call('resize', { id, cols: d.cols, rows: d.rows }).catch(() => {});
  }
  const take = () => { if (!lead) { lead = true; size(); } };
  let timer = 0;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(size, 80); }).observe(box);
  box.addEventListener('focusin', take);

  function close() { open++; id = null; if (term) term.dispose(); term = fit = null; box.replaceChildren(); }
  async function show(next) {
    if (next === id) return;
    close();
    if (!next) return;
    id = next; seq = 0; early = []; mute = true; lead = claims;
    const mine = open, style = getComputedStyle(document.documentElement);
    term = new Terminal({ fontFamily: style.getPropertyValue('--hx-font-data').trim(), fontSize: 13, theme: theme(look), scrollback: 5000, cursorBlink: false, minimumContrastRatio: 4.5 });
    fit = new FitAddon(); term.loadAddon(fit); term.open(box);
    term.attachCustomKeyEventHandler(e => {
      if (e.type !== 'keydown') return true;
      const k = e.key.toLowerCase(), only = e.ctrlKey && !e.altKey && !e.metaKey;
      if (only && k === 'v') return false;                          // the page's own paste
      if (only && k === 'c' && term.hasSelection()) return false;   // the page's own copy
      if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); send('\x1b\r'); return false; }   // a new line in the message
      return true;
    });
    term.onData(d => { if (!mute && !AUTOMATIC.test(d)) send(d); });
    try {
      const a = await call('attach', { id });
      if (mine !== open) return;
      term.resize(a.cols, a.rows);
      seq = a.seq;
      const t = term;
      t.write(a.data, () => { if (t === term) mute = false; });
      for (const m of early) news(m);
      early = null;
      size();
    } catch (e) { if (mine === open) { close(); onError(e); } }
  }
  function news(m) {
    if (!term || m.id !== id) return;
    if (m.kind === 'data') {
      if (early && !seq) early.push(m);
      else if (m.seq > seq) { seq = m.seq; term.write(m.data); }
    } else if (m.kind === 'size' && (m.cols !== term.cols || m.rows !== term.rows)) { lead = false; term.resize(m.cols, m.rows); }
  }
  return {
    show, news, get id() { return id; },
    focus() { if (term) term.focus(); },
    look(t) { look = t; if (term) term.options.theme = theme(t); },
    text() { if (!term) return ''; const b = term.buffer.active; return Array.from({ length: b.length }, (x, i) => b.getLine(i).translateToString(true)).join('\n'); },
  };
}
