// The example feature: one note, saved half a second after the last key and when the panel closes.
import { connect } from '/_hex/client.mjs';

const hex = await connect();
const note = document.querySelector('#note'), state = document.querySelector('#state');
let timer = 0;

async function save() {
  clearTimeout(timer); timer = 0;
  try { await hex.write('note', { text: note.value }); if (!timer) state.textContent = 'Mentve'; }
  catch { state.textContent = 'Nincs mentve'; }
}
function changed() { state.textContent = '…'; clearTimeout(timer); timer = setTimeout(save, 500); }

// The same note may be open in the phone view. Text typed here and not saved yet stays: it is saved in a moment and goes over there.
hex.onDocument('note', ({ data }) => {
  if (timer || data.text === note.value) return;
  const at = note.selectionStart;
  note.value = data.text;
  note.setSelectionRange(at, at);
});
try {
  const saved = await hex.read('note');                             // version 1 is the only one so far, so there is nothing to convert
  note.value = saved ? saved.data.text : '';
  note.disabled = false;
  note.addEventListener('input', changed);
  hex.onFlush(() => (timer ? save() : undefined));
  hex.onCommand('add-date', () => {
    note.setRangeText(new Date().toLocaleDateString('hu-HU'), note.selectionStart, note.selectionEnd, 'end');
    note.focus();
    changed();
  });
} catch (e) {
  state.textContent = e.code === 'newer' ? 'Ez a jegyzet újabb HEX-ből való, itt nem szerkeszthető.' : 'A jegyzet nem olvasható.';
}
