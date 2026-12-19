// STUB · owner F4 (vector 7 voice capture: typed + speech-to-text into the dock; the voice-assistant fork lives in
// Otletter/forks/assistant/). Replace this file. Register input 'voice' (emits { type: 'drop', text, source: 'voice' },
// HARNESS.md §2.3). The microphone starts only on a press, shows that it is on, and stops when the page is hidden.
OtletterApp.inputs.register('voice', {
  planned: true, owner: 'F4', label: 'Hang (tervben)',
  start() { return () => {}; },
});
