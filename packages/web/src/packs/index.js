// Every keyword pack the app offers. To add a franchise, copy one pack file,
// change its id, name, blurb and words, then add it to this list.
import twentyOnePilots from './twenty-one-pilots.js';
import classicCiphers from './classic-ciphers.js';
import gravityFalls from './gravity-falls.js';

export const PACKS = [twentyOnePilots, classicCiphers, gravityFalls];

// Her own words, typed in the app and saved in her browser, show up as one more pack.
export const CUSTOM_PACK_ID = 'custom';
