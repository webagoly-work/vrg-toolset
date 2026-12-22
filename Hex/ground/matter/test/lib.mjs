import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
export const at = p => fileURLToPath(new URL('../' + p, import.meta.url));
export const vectors = () => JSON.parse(fs.readFileSync(at('vectors.json'), 'utf8'));
