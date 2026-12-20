// STUB · owner F3 (vector 3: Kézjel camera gestures in the Tér + the face point grid, stored locally and encrypted).
// Replace this file. Register input 'camera' (start(ctx) → stop; emits grab / move / throw / fuse / orbit / zoom,
// HARNESS.md §2.3); the face vault (format otletter-face v1, §2.6) and the pure gesture engine go in Otletter/face/ and
// here. The camera starts only on a press, shows that it is on, and stops when the page is hidden.
OtletterApp.inputs.register('camera', {
  planned: true, owner: 'F3', label: 'Kézjel kamera (tervben)',
  start() { return () => {}; },
});
