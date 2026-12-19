// Ötlettér · the dock: typed text → a drop action (HARNESS.md §2.3). Enter drops, Shift+Enter is a new line.
'use strict';
OtletterApp.inputs.register('typed', {
  label: 'Gépelés',
  start(ctx) {
    const form = document.getElementById('dokk'), box = document.getElementById('uj');
    const submit = e => {
      e.preventDefault(); const text = box.value.trim(); if (!text) return;
      ctx.emit({ type: 'drop', text, source: 'typed' });
      box.value = ''; box.style.height = '';
    };
    const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(140, box.scrollHeight) + 'px'; };
    const key = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } };
    form.addEventListener('submit', submit); box.addEventListener('input', grow); box.addEventListener('keydown', key);
    return () => { form.removeEventListener('submit', submit); box.removeEventListener('input', grow); box.removeEventListener('keydown', key); };
  },
});
