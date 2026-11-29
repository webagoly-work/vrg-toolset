// wav.js — 16-bit PCM mono samples (an Int16Array or a Buffer of little-endian int16) → a WAV file in memory, for the engine's HTTP call.
'use strict';

function toWav(pcm, sampleRate = 16000) {
  const data = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24); h.writeUInt32LE(sampleRate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
// the duration of a PCM16 mono buffer in ms
const msOf = (bytes, sampleRate = 16000) => Math.round((bytes / 2) / sampleRate * 1000);

// the loudest 20 ms frame of a PCM16 mono buffer, as its RMS in int16 units (0…32767): the silence gate compares this with a floor.
// ~200 ≈ -44 dBFS: room noise stays under it, speech a hand's width from a headset or desk microphone is well over it.
function peakRms(pcm, frame = 320) {
  const data = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const n = Math.floor(data.length / 2);
  let best = 0;
  for (let s = 0; s < n; s += frame) {
    const e = Math.min(n, s + frame);
    let sum = 0;
    for (let i = s; i < e; i++) { const v = data.readInt16LE(i * 2); sum += v * v; }
    const r = Math.sqrt(sum / Math.max(1, e - s));
    if (r > best) best = r;
  }
  return Math.round(best);
}

module.exports = { toWav, msOf, peakRms };
