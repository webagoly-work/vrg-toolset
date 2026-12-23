// What layer 4 needs from below. Layer 1 (Matter) is imported directly. Storage is layer 2's: layer 4 is handed a store that can do this much.
//   get(idText)  -> the item stored as current under that ID, or null. The same answer every time it is asked.
//   put(item)    -> stores the item under its ID as the next version; earlier versions stay with layer 2.
//   ids()        -> every ID in the store, one after another (may be walked in pieces).
export const STORE_NEEDS = ['get', 'put', 'ids'];
export function checkStore(store) {
  for (const n of STORE_NEEDS) if (!store || typeof store[n] !== 'function') throw new Error(`meaning.needs: the store lacks ${n}()`);
  return store;
}
export const lookupOf = store => idText => store.get(idText) || null;
export function* itemsOf(store) { for (const i of store.ids()) { const v = store.get(i); if (v) yield v; } }
