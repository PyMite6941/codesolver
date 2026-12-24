// Settings: load, save and apply. Everything lives in localStorage, so it stays
// on her device and needs no server or account.

import { cleanSettings } from './sanitize.js';
import { PACKS, CUSTOM_PACK_ID } from './packs/index.js';
import { METHODS } from './methods.js';

const STORAGE_KEY = 'codesolver.settings';

// Every value a saved setting is allowed to have. Anything else is thrown away on load.
const KNOWN = {
  themes: ['system', 'light', 'dark', 'yellow', 'red', 'contrast'],
  modes: ['saver', 'balanced', 'max'],
  processing: ['parallel', 'sequential'],
  inputs: ['text', 'photo', 'video', 'audio'],
  packs: [...PACKS.map((p) => p.id), CUSTOM_PACK_ID],
  methods: METHODS.map((m) => m.id),
};

// Start from what the device already asks for, so the app is accessible on first open.
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const DEFAULTS = Object.freeze({
  input: 'text',        // text | photo (shown as Image) | video | audio: where the coded message comes from
  theme: 'system',      // system | light | dark | yellow | red | contrast
  textScale: 1,         // 1 = 100%, 2 = 200%
  readableFont: false,
  wideLines: false,
  monoResults: true,
  reduceMotion: prefersReducedMotion,
  announce: true,       // screen reader progress messages
  pauseHidden: true,    // pause the solver when the tab is hidden
  retroEffects: !prefersReducedMotion, // scanlines and the noisy "tuning in" text
  processing: 'parallel', // parallel (many workers) | sequential (one try at a time)
  mode: 'balanced',     // saver | balanced | max
  packs: ['twenty-one-pilots'], // keyword packs ticked
  // methods ticked: Vigenère and everything quick that needs no keyword
  methods: [...METHODS.filter((m) => m.keyless && m.id !== 'cryptogram').map((m) => m.id), 'vigenere'],
  customWords: [],              // her own pack
});

// "Reset to defaults" only resets how the page looks and behaves,
// never her own words or which packs she picked.
const DISPLAY_KEYS = ['theme', 'textScale', 'readableFont', 'wideLines', 'monoResults',
  'reduceMotion', 'announce', 'pauseHidden', 'retroEffects'];

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return cleanSettings(saved, DEFAULTS, KNOWN);
  } catch {
    return { ...DEFAULTS }; // broken JSON or storage blocked: fall back quietly
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing can block storage. The settings still work until the tab closes.
  }
}

// Turn the settings object into classes and variables on <html>.
// styles.css does the rest, so this function never touches colors directly.
export function applySettings(s) {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.style.setProperty('--text-scale', String(s.textScale));
  root.classList.toggle('readable-font', s.readableFont);
  root.classList.toggle('wide-lines', s.wideLines);
  root.classList.toggle('mono-results', s.monoResults);
  root.classList.toggle('reduce-motion', s.reduceMotion);
  root.classList.toggle('retro', s.retroEffects && !s.reduceMotion);
}

// Wire the Settings dialog to a settings object. onChange runs after every change.
export function bindSettingsDialog(dialog, settings, onChange) {
  const $ = (sel) => dialog.querySelector(sel);
  const checks = {
    readableFont: $('#readable-font'),
    wideLines: $('#wide-lines'),
    monoResults: $('#mono-results'),
    reduceMotion: $('#reduce-motion'),
    announce: $('#announce'),
    pauseHidden: $('#pause-hidden'),
    retroEffects: $('#retro-effects'),
  };
  const scale = $('#text-scale');
  const scaleOut = $('#text-scale-out');

  function fill() {
    dialog.querySelectorAll('input[name="theme"]').forEach((r) => { r.checked = r.value === settings.theme; });
    dialog.querySelectorAll('input[name="processing"]').forEach((r) => { r.checked = r.value === settings.processing; });
    for (const [key, box] of Object.entries(checks)) box.checked = settings[key];
    scale.value = settings.textScale;
    scaleOut.textContent = `${Math.round(settings.textScale * 100)}%`;
  }

  function update(patch) {
    Object.assign(settings, patch);
    applySettings(settings);
    saveSettings(settings);
    fill();
    onChange?.(settings);
  }

  dialog.querySelectorAll('input[name="theme"]').forEach((r) =>
    r.addEventListener('change', () => update({ theme: r.value })));
  dialog.querySelectorAll('input[name="processing"]').forEach((r) =>
    r.addEventListener('change', () => update({ processing: r.value })));
  for (const [key, box] of Object.entries(checks)) {
    box.addEventListener('change', () => update({ [key]: box.checked }));
  }
  scale.addEventListener('input', () => update({ textScale: Number(scale.value) }));
  $('#reset-settings').addEventListener('click', () =>
    update(Object.fromEntries(DISPLAY_KEYS.map((k) => [k, DEFAULTS[k]]))));

  fill();
  return { fill, update };
}
