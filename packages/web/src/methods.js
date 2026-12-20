// The keyword-based methods the frontend knows how to show.
// Your backend says which ones it can really run (getCapabilities().methods);
// the rest show as "not built yet" and can't be ticked.
export const METHODS = [
  { id: 'vigenere', name: 'Vigenère', tag: 'VIG', note: 'Shift each letter by the key, letter by letter' },
  { id: 'beaufort', name: 'Beaufort', tag: 'BEA', note: 'Like Vigenère, but subtract the text from the key' },
  { id: 'autokey', name: 'Autokey', tag: 'AUT', note: 'The key is followed by the message itself' },
  { id: 'keyed-alphabet', name: 'Keyword alphabet', tag: 'KEY', note: 'The key scrambles the alphabet (substitution)' },
  { id: 'playfair', name: 'Playfair', tag: 'PLF', note: 'Pairs of letters in a 5 by 5 key square' },
  { id: 'columnar', name: 'Columnar', tag: 'COL', note: 'Letters rearranged in columns ordered by the key' },
];

export const methodById = (id) => METHODS.find((m) => m.id === id);
