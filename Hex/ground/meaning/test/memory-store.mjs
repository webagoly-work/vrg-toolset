// A store in memory, for tests only. The real one is layer 2 (Keeping). It keeps every version, as layer 2 must.
import { checkStore } from '../core/needs.mjs';
export function memoryStore(items = []) {
  const now = new Map(), versions = new Map();
  const store = {
    get: idText => now.get(idText) || null,
    put(item) { const k = item.id.text; if (!versions.has(k)) versions.set(k, []); versions.get(k).push(item); now.set(k, item); return item; },
    ids: () => now.keys(),
    versions: idText => versions.get(idText) || [],
  };
  for (const it of items) store.put(it);
  return checkStore(store);
}
