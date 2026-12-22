// names.mjs: the order of every list of names a person reads: as Windows Explorer has it (file2 before file10; the Founder, 2026-12-22).
//   import { byName } from '/_hex/names.mjs';   byName(list, x => x.title)   → a new list; equal names keep their places
// The order itself is the foundation's (Hex/ground/matter, SPEC §3.4), used in place. '../../../ground/' is Hex/ground/ on disk; in a page,
// where a path cannot climb above the root, it is /ground/. For another system's order change LIST_ORDER.
import { sortKey } from '../../../ground/matter/core/text.mjs';
import { compare } from '../../../ground/matter/core/bytes.mjs';

export const LIST_ORDER = 'hu-windows-1';
const keyOf = name => sortKey(String(name).toWellFormed(), LIST_ORDER);      // a title cut through an emoji is no reason to fail
export const byName = (list, nameOf = x => x) => list.map(x => [keyOf(nameOf(x)), x]).sort((a, b) => compare(a[0], b[0])).map(p => p[1]);
