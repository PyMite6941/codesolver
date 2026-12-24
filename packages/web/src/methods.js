// The methods the frontend knows how to show. `keyless` ones need no keyword.
// Your backend says which ones it can really run (getCapabilities().methods);
// the rest show as "not built yet" and can't be ticked.
export const METHODS = [
  { id: 'caesar', name: 'Caesar', tag: 'CAE', keyless: true, note: 'Every letter moved the same number of places; ROT13 is a shift of 13' },
  { id: 'atbash', name: 'Atbash', tag: 'ATB', keyless: true, note: 'The alphabet mirrored, A for Z, with or without a shift' },
  { id: 'a1z26', name: 'A1Z26', tag: 'NUM', keyless: true, note: 'Numbers for letters: 1 is A, 26 is Z' },
  { id: 'reverse', name: 'Backwards', tag: 'REV', keyless: true, note: 'The whole message, or each word, written backwards' },
  { id: 'morse', name: 'Morse', tag: 'MOR', keyless: true, note: 'Dots and dashes; a slash or a double space between words' },
  { id: 'computer', name: 'Computer codes', tag: 'BIN', keyless: true, note: 'Binary, hex, character numbers and Base64' },
  { id: 'square', name: 'Tap code / Polybius', tag: 'TAP', keyless: true, note: 'Pairs of numbers from 1 to 5' },
  { id: 'bacon', name: 'Bacon', tag: 'BAC', keyless: true, note: 'Groups of five As and Bs' },
  { id: 'rail-fence', name: 'Rail fence', tag: 'RAI', keyless: true, note: 'Written in a zigzag, read off row by row' },
  { id: 'hidden', name: 'Hidden letters', tag: 'HID', keyless: true, note: 'First or last letters of words or lines, or odd capitals' },
  { id: 'cryptogram', name: 'Cryptogram', tag: 'CRY', keyless: true, note: 'Any swapped alphabet, or symbols typed as letters; best with 100 letters or more' },
  { id: 'vigenere', name: 'Vigenère', tag: 'VIG', note: 'Shift each letter by the key, letter by letter' },
  { id: 'beaufort', name: 'Beaufort', tag: 'BEA', note: 'Like Vigenère, but subtract the text from the key' },
  { id: 'autokey', name: 'Autokey', tag: 'AUT', note: 'The key is followed by the message itself' },
  { id: 'keyed-alphabet', name: 'Keyword alphabet', tag: 'KEY', note: 'The key scrambles the alphabet (substitution)' },
  { id: 'playfair', name: 'Playfair', tag: 'PLF', note: 'Pairs of letters in a 5 by 5 key square' },
  { id: 'columnar', name: 'Columnar', tag: 'COL', note: 'Letters rearranged in columns ordered by the key' },
];

export const methodById = (id) => METHODS.find((m) => m.id === id);
