// The built-in items of layer 4: the types every store holds. They are ordinary items; their IDs are derived, so every device gets the same ones.
import { typed, id as ID } from '../../matter/core/index.mjs';
import { FORM } from './meaning.mjs';
const idOf = name => typed('id', ID.derive('hex/meaning', name));
const D = (key, kind, extra) => ({ key, kind, ...(extra || {}) });
const to = (...names) => ({ to: names.map(n => idOf(n)).sort((a, b) => (a.text < b.text ? -1 : 1)) });
const TYPES = {
  'type-1': ['name', 'A description of one sort of item: which fields it has and what each means.',
    [D('name', 'text', { need: true }), D('label', 'map'), D('meaning', 'map'), D('title', 'text'), D('fields', 'list', { need: true, of: 'map' }), D('after', 'id', to('type-1'))]],
  'tag-1': ['name', 'A label that can be put on any item. It has a main name, other names and wider tags.',
    [D('name', 'text', { need: true }), D('label', 'map'), D('also', 'list', { of: 'text' }), D('meaning', 'map'), D('wider', 'list', { of: 'id', ...to('tag-1') })]],
  'file-1': ['names', 'What is known about one file: its fingerprint, size, the names it was seen under, its format and how the format is known.',
    [D('content', 'fingerprint', { need: true }), D('size', 'number', { need: true }), D('names', 'list', { of: 'text' }), D('format', 'id', to('format-1')), D('format-by', 'text', { choices: ['checked', 'name', 'said', 'signature'] })]],
  'format-1': ['name', 'A description of a file format: how to recognise it, where it is written down, and what a reader needs.',
    [D('name', 'text', { need: true }), D('label', 'map'), D('meaning', 'map'), D('endings', 'list', { of: 'text' }), D('media', 'list', { of: 'text' }), D('signs', 'list', { of: 'list' }), D('kind-of', 'id', to('format-1')),
      D('known-as', 'map'), D('spec', 'list', { of: 'map' }), D('open', 'yes-no'), D('plain', 'yes-no'), D('protected', 'yes-no'), D('needs', 'list', { of: 'text' }), D('patents', 'text'), D('opens-with', 'list', { of: 'map' })]],
  'conversion-1': ['name', 'A recipe of simple steps that turns an item of one type into an item of another type.',
    [D('from', 'id', { need: true, ...to('type-1') }), D('to', 'id', { need: true, ...to('type-1') }), D('steps', 'list', { need: true, of: 'map' }), D('name', 'text'), D('meaning', 'map'), D('back', 'id', to('conversion-1'))]],
};
export const builtinItems = () => Object.keys(TYPES).map(name => {
  const [title, meaning, fields] = TYPES[name];
  return { form: FORM, id: idOf(name), type: idOf('type-1'), fields: { name, title, meaning: { en: meaning }, fields }, legend: { [idOf('type-1').text]: 'type-1' } };
});
