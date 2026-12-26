// Ködkamra, the stage page. Built by build.js from src/modules (plain modules, tested with node) and src/parts (this glue).
(() => {
'use strict';
const canvas = document.getElementById('stage'),
  gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
if (!gl) {
  document.body.classList.add('nogl');
  return;
}
