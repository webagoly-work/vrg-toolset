// scenes: the recipes the stage page starts with, as data. Each ends upright and fitted, so any two can be morphed.
// SCENES[name](n) -> a vrg-recipe with about n points. "loaded" is whatever file was dropped on the page (the asset 'loaded').
import { RECIPE_FORMAT, RECIPE_VERSION } from './recipe.js';

const sceneOf = (nodes, seed = 1) => ({ format: RECIPE_FORMAT, version: RECIPE_VERSION, seed, nodes });
const sceneEnd = (from) => [
  { id: 'up', op: 'upright', in: [from] },
  { id: 'fit', op: 'fit', params: { size: 2 } },
];
export const SCENE_NAMES = { house: 'House', ring: 'Ring', ball: 'Ball', slab: 'Slab', loaded: 'Loaded file' };
export const SCENES = {
  // walls, a gable roof (a square bar on its edge, cut at the eaves) and the ground it stands on
  house: (n) =>
    sceneOf([
      { id: 'walls', op: 'shape', params: { shape: 'box', n: Math.round(n * 0.5), size: [3, 1.6, 2] } },
      { id: 'wallsC', op: 'colour', params: { by: 'P', part: 1, from: [0.55, 0.42, 0.3], to: [0.95, 0.85, 0.7] } },
      { id: 'bar', op: 'shape', params: { shape: 'box', n: Math.round(n * 0.6), size: [3.2, 1.5, 1.5] } },
      { id: 'barT', op: 'transform', params: { turn: [45, 0, 0] } },
      { id: 'roof', op: 'crop', params: { lo: [-9, 0, -9], hi: [9, 9, 9] } },
      { id: 'roofT', op: 'transform', params: { move: [0, 0.8, 0] } },
      { id: 'roofC', op: 'colour', params: { by: 'P', part: 1, from: [0.6, 0.2, 0.15], to: [0.9, 0.4, 0.25] } },
      { id: 'ground', op: 'shape', params: { shape: 'disc', n: Math.round(n * 0.2), size: [5, 0, 0] } },
      { id: 'groundT', op: 'transform', params: { move: [0, -0.8, 0] } },
      { id: 'groundC', op: 'colour', params: { by: 'P', part: 0, from: [0.2, 0.35, 0.25], to: [0.3, 0.5, 0.3] } },
      { id: 'built', op: 'merge', in: ['wallsC', 'roofC'] },
      { id: 'all', op: 'merge', in: ['built', 'groundC'] },
      ...sceneEnd('all'),
    ]),
  ring: (n) =>
    sceneOf([
      { id: 'ring', op: 'shape', params: { shape: 'torus', n, size: [3, 0.9, 0] } },
      { id: 'tilt', op: 'transform', params: { turn: [25, 0, 10] } },
      { id: 'c', op: 'colour', params: { by: 'P', part: 0, from: [0.2, 0.7, 1], to: [1, 0.5, 0.9] } },
      ...sceneEnd('c'),
    ]),
  ball: (n) =>
    sceneOf([
      { id: 'ball', op: 'shape', params: { shape: 'sphere', n, size: [2, 0, 0] } },
      { id: 'c', op: 'colour', params: { by: 'P', part: 1, from: [1, 0.6, 0.2], to: [1, 0.95, 0.7] } },
      ...sceneEnd('c'),
    ]),
  slab: (n) =>
    sceneOf([
      { id: 'slab', op: 'shape', params: { shape: 'box', n, size: [3, 0.15, 2] } },
      { id: 'j', op: 'jitter', params: { amount: 0.01 } },
      { id: 'c', op: 'colour', params: { by: 'P', part: 2, from: [0.4, 0.9, 0.7], to: [0.1, 0.4, 0.8] } },
      ...sceneEnd('c'),
    ]),
  loaded: () => sceneOf([{ id: 'file', op: 'asset', params: { name: 'loaded' } }, ...sceneEnd('file')]),
};
