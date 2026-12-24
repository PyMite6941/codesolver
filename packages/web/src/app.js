// The view: reads the page, calls the controller, draws the radio, log and results.
// No decoding happens here. All of that comes from your backend through CONTRACT.md.

import { loadSettings, applySettings, bindSettingsDialog, saveSettings } from './settings.js';
import { buildKeyList, Runner } from './controller.js';
import { bindMediaInput, KIND_NAMES } from './media-input.js';
import { loadBackend } from './backend.js';
import { PACKS, CUSTOM_PACK_ID } from './packs/index.js';
import { METHODS, methodById } from './methods.js';
import { cleanCiphertext, cleanKeyList, cleanResults, cleanText, LIMITS } from './sanitize.js';

const METHOD_IDS = METHODS.map((m) => m.id);
const safe = (value, max = 128) => cleanText(String(value ?? ''), max).text;

const $ = (sel) => document.querySelector(sel);
const els = {
  form: $('#decode-form'), cipher: $('#ciphertext'), keys: $('#keys'),
  packs: $('#packs'), methods: $('#methods'), keyless: $('#keyless-methods'), custom: $('#custom-words'),
  keyCount: $('#key-count'), run: $('#run'), stop: $('#stop'),
  needle: $('#needle'), progressText: $('#progress-text'),
  onAir: $('#on-air'), nowMethod: $('#now-method'), nowKey: $('#now-key'),
  signal: $('#signal-text'), signalMeta: $('#signal-meta'), signalClean: $('#signal-clean'),
  dial: $('#dial'), channels: $('#channels'), log: $('#log'), sr: $('#sr-status'),
  results: $('#results'), empty: $('#results-empty'), banner: $('#backend-banner'),
  dialog: $('#settings'), openSettings: $('#open-settings'), deviceInfo: $('#device-info'),
  plan: $('#worker-plan'),
};

// ---------- settings ----------
const settings = loadSettings();
applySettings(settings);
let lastProcessing = settings.processing;
bindSettingsDialog(els.dialog, settings, () => {
  drawSignal();
  if (settings.processing !== lastProcessing) {
    lastProcessing = settings.processing;
    runner.setProcessing(settings.processing);
    drawPlan();
  }
});
els.openSettings.addEventListener('click', () => els.dialog.showModal());
const motionOn = () => settings.retroEffects && !settings.reduceMotion &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- backend ----------
const backend = await loadBackend();
const caps = backend.getCapabilities();
const supported = new Set(caps.methods ?? ['vigenere']);
els.deviceInfo.textContent = `This device reports ${caps.cores} CPU threads. ` +
  (caps.wasm ? 'The fast C engine is loaded.' : 'The fast C engine is not loaded yet.');
if (backend.kind === 'mock') {
  els.banner.hidden = false;
  els.banner.textContent = 'Demo mode: the decoder is not connected yet, so every result is a placeholder.';
}

const countTries = backend.countTries ?? ((keys, methods) => keys.length * methods.length);

// ---------- chips: packs and methods ----------
function chip({ name, value, label, small, checked, disabled, title }) {
  const wrap = document.createElement('label');
  wrap.className = 'chip';
  if (title) wrap.title = title;
  const input = document.createElement('input');
  input.type = 'checkbox'; input.name = name; input.value = value;
  input.checked = checked; input.disabled = disabled;
  const face = document.createElement('span');
  face.append(label);
  if (small) { const s = document.createElement('small'); s.textContent = small; face.append(s); }
  wrap.append(input, face);
  return wrap;
}

for (const p of PACKS) {
  els.packs.append(chip({
    name: 'pack', value: p.id, label: p.name, small: String(p.words.length),
    checked: settings.packs.includes(p.id), title: p.blurb,
  }));
}
els.packs.append(chip({
  name: 'pack', value: CUSTOM_PACK_ID, label: 'Your own pack',
  small: String(settings.customWords.length), checked: settings.packs.includes(CUSTOM_PACK_ID),
}));

for (const m of METHODS) {
  const ok = supported.has(m.id);
  (m.keyless ? els.keyless : els.methods).append(chip({
    name: 'method', value: m.id, label: m.name, small: ok ? m.tag : 'not built yet',
    checked: ok && settings.methods.includes(m.id), disabled: !ok, title: m.note,
  }));
}

const checkedValues = (name) => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);

els.custom.value = settings.customWords.join(', ');
els.custom.addEventListener('input', () => {
  settings.customWords = cleanKeyList(els.custom.value, LIMITS.customWords);
  saveSettings(settings);
  els.packs.querySelector(`input[value="${CUSTOM_PACK_ID}"] + span small`).textContent = String(settings.customWords.length);
  updateCount();
});

document.querySelectorAll('input[name="mode"]').forEach((r) => { r.checked = r.value === settings.mode; });

function currentKeys() { return buildKeyList(els.keys.value, checkedValues('pack'), settings.customWords); }
function updateCount() {
  const keys = currentKeys(), methods = checkedValues('method');
  els.keyCount.textContent = `${keys.length} keywords, ${methods.length} method${methods.length === 1 ? '' : 's'} = ${countTries(keys, methods)} tries`;
}
els.form.addEventListener('change', (e) => {
  if (e.target.name === 'pack') { settings.packs = checkedValues('pack'); saveSettings(settings); }
  if (e.target.name === 'method') { settings.methods = checkedValues('method'); saveSettings(settings); }
  if (e.target.name === 'mode') { runner.setMode(e.target.value); saveSettings(settings); drawPlan(); }
  updateCount();
});
els.keys.addEventListener('input', updateCount);

// ---------- live state ----------
let results = [];
let dialTouched = false;
let lastQuarter = -1;
const say = (text) => { if (settings.announce) els.sr.textContent = text; };

const runner = new Runner(backend.createSolver, settings, {
  onStart(total) {
    results = []; dialTouched = false; lastQuarter = -1;
    els.log.replaceChildren();
    setLive(true);
    drawProgress(0, total);
    drawResults();
    logLine(null, `scan started: ${total} tries`, true);
    say(`Scanning ${total} combinations.`);
  },
  onProgress(done, total) {
    drawProgress(done, total);
    const q = Math.floor((done / total) * 4);
    if (q > lastQuarter && q < 4) { lastQuarter = q; say(`${q * 25} percent scanned.`); }
  },
  onTrying(method, key) {
    const tag = methodById(method)?.tag ?? '???';
    const k = safe(key, LIMITS.keyLength);
    els.nowMethod.textContent = tag;
    els.nowKey.textContent = k;
    logLine(tag, k);
  },
  onWorkers: drawChannels,
  onPartial(list) { results = cleanResults(list, METHOD_IDS); drawResults(); },
  onDone(list) {
    results = cleanResults(list, METHOD_IDS); setLive(false); drawResults();
    logLine(null, list.length ? `done. best: ${list[0].key}` : 'done. nothing found', true);
    say(list.length ? `Done. Best guess uses the key ${list[0].key}.` : 'Done. No results.');
  },
  onStopped(list) {
    results = cleanResults(list, METHOD_IDS); setLive(false); drawResults();
    els.progressText.textContent = 'Stopped. Showing the best guesses so far.';
    logLine(null, 'stopped', true);
    say('Stopped.');
  },
  onError(err) {
    setLive(false);
    const msg = safe(err?.message ?? 'unknown error', 300);
    els.progressText.textContent = `Something went wrong: ${msg}`;
    logLine(null, `error: ${msg}`, true);
    say('Something went wrong.');
    console.error(err);
  },
  onPause(paused) {
    els.progressText.textContent = paused ? 'Paused while this tab is hidden.' : 'Back on air.';
    els.onAir.textContent = paused ? 'PAUSED' : 'ON AIR';
  },
}, countTries);

// ---------- image, video and audio input ----------
const media = bindMediaInput({
  settings,
  save: () => saveSettings(settings),
  workers: () => backend.workerCount?.(settings) ?? 1,
  onBusy: () => { els.run.disabled = runner.running || media.busy; },
  say,
});

els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (media.busy) return;
  const cleaned = cleanCiphertext(els.cipher.value);
  const ciphertext = cleaned.text.trim();
  const keys = currentKeys();
  const methods = checkedValues('method').filter((id) => supported.has(id));
  if (!ciphertext) return complain(settings.input === 'text' ? 'Paste some coded text first.' : `Choose ${KIND_NAMES[settings.input]} first, or type the code.`, els.cipher);
  if (!methods.length) return complain('Tick at least one method.', els.keyless.querySelector('input:not(:disabled)'));
  if (!countTries(keys, methods)) return complain('Those methods need a keyword. Type one or tick a keyword pack.', els.keys);
  runner.run(ciphertext, keys, methods);
  // Tell her when the cleaner changed something, so a result never surprises her.
  const notes = [];
  if (cleaned.removed) notes.push(`removed ${cleaned.removed} hidden or control character${cleaned.removed === 1 ? '' : 's'}`);
  if (cleaned.truncated) notes.push(`cut the text to ${LIMITS.ciphertext.toLocaleString()} characters`);
  if (keys.length >= LIMITS.keyCount) notes.push(`used the first ${LIMITS.keyCount.toLocaleString()} keywords`);
  if (notes.length) logLine(null, `cleaner ${notes.join(', ')}`, true);
});
els.stop.addEventListener('click', () => runner.stop());

function complain(msg, focusEl) { els.progressText.textContent = msg; say(msg); focusEl?.focus(); }

// ---------- drawing ----------
// Says what the Processing and Power settings add up to on this device.
function drawPlan() {
  if (settings.processing === 'sequential') {
    els.plan.textContent = 'Sequential: one try at a time, so Power has no effect. Change this in Settings.';
    return;
  }
  const n = backend.workerCount?.(settings);
  els.plan.textContent = !n ? 'Parallel processing is on.'
    : n === 1 ? 'Parallel is on, but this Power level uses one worker.'
    : `Parallel: up to ${n} workers at once.`;
}

function setLive(live) {
  els.run.disabled = live || media.busy;
  els.stop.disabled = !live;
  els.form.setAttribute('aria-busy', String(live));
  els.onAir.textContent = live ? 'ON AIR' : 'OFF AIR';
  els.onAir.classList.toggle('live', live);
  if (!live) { els.channels.replaceChildren(); stopStatic(); drawSignal(); }
  else startStatic();
}

function drawProgress(done, total) {
  const pct = total ? (done / total) * 100 : 0;
  els.needle.style.left = `calc(${pct}% - 2px)`;
  els.progressText.textContent = `${done} / ${total} tried · ${Math.round(pct)}%`;
}

const MAX_LOG = 150;
function logLine(tag, text, hit = false) {
  const li = document.createElement('li');
  if (hit) li.className = 'hit';
  if (tag) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = tag; li.append(t); }
  li.append(tag ? text : `> ${text}`);
  els.log.append(li);
  while (els.log.childElementCount > MAX_LOG) els.log.firstElementChild.remove();
  els.log.scrollTop = els.log.scrollHeight;
}

function drawChannels(raw) {
  const list = Array.isArray(raw) ? raw.slice(0, 64) : [];
  const fastest = Math.max(1, ...list.map((w) => w.rate || 0));
  els.channels.replaceChildren(...list.map((w) => {
    const li = document.createElement('li');
    const name = document.createElement('span'); name.className = 'ch-name';
    const id = Number.isInteger(w?.id) ? w.id : 0;
    const rate = Number.isFinite(Number(w?.rate)) ? Math.round(Number(w.rate)) : '?';
    name.textContent = `CH ${String(id + 1).padStart(2, '0')} · ${rate}/s`;
    const now = document.createElement('span'); now.className = 'ch-now';
    now.textContent = `${methodById(w?.method)?.tag ?? '???'} ${safe(w?.key, LIMITS.keyLength)}`;
    const bar = document.createElement('div'); bar.className = 'ch-bar';
    const fill = document.createElement('i'); fill.style.width = `${((w.rate || 0) / fastest) * 100}%`;
    bar.append(fill);
    li.append(name, now, bar);
    return li;
  }));
}

// Results list + the dial that tunes between them.
function drawResults() {
  els.empty.hidden = results.length > 0;
  els.dial.max = String(Math.max(0, results.length - 1));
  els.dial.disabled = results.length === 0;
  if (!dialTouched) els.dial.value = '0';
  const selected = Number(els.dial.value);

  els.results.replaceChildren(...results.map((r, i) => {
    const li = document.createElement('li');
    if (i === selected) li.className = 'selected';
    const head = document.createElement('span'); head.className = 'head';
    const tag = document.createElement('span'); tag.className = 'tag';
    tag.textContent = methodById(r.method)?.tag ?? r.method ?? '?';
    const key = document.createElement('span'); key.className = 'key'; key.textContent = r.key;
    head.append(tag, key);

    const plain = document.createElement('span'); plain.className = 'plain';
    plain.textContent = r.plaintext;           // textContent: decoded text can never inject HTML

    const score = document.createElement('span'); score.className = 'score';
    const meter = document.createElement('meter');
    meter.min = 0; meter.max = 1; meter.value = clamp01(r.score);
    meter.setAttribute('aria-label', `Score for ${r.key}`);
    const num = document.createElement('span'); num.textContent = `signal ${Number(r.score).toFixed(2)}`;
    const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'copy';
    copy.textContent = 'Copy';
    copy.setAttribute('aria-label', `Copy the text decoded with ${r.key}`);
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(r.plaintext); copy.textContent = 'Copied'; }
      catch { copy.textContent = 'Copy failed'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
    });
    score.append(meter, num, copy);
    li.append(head, plain, score);
    return li;
  }));
  drawSignal();
}

els.dial.addEventListener('input', () => { dialTouched = true; drawResults(); });

// The signal display: the selected guess, with static that fades as the score rises.
const NOISE = '#%&*+=?/\\|<>~^:;!·░▒';
function selectedResult() { return results[Number(els.dial.value)] ?? null; }

function drawSignal(noisy = false) {
  const r = selectedResult();
  if (!r) {
    els.signal.textContent = '· · · static · · ·';
    els.signalMeta.textContent = '';
    els.signalClean.textContent = '';
    els.dial.setAttribute('aria-valuetext', 'No guesses yet');
    return;
  }
  const label = `${methodById(r.method)?.name ?? r.method} with ${r.key}`;
  els.dial.setAttribute('aria-valuetext', `Guess ${Number(els.dial.value) + 1}: ${label}`);
  els.signalMeta.textContent = `${label} · signal ${Number(r.score).toFixed(2)}`;
  els.signalClean.textContent = `Guess ${Number(els.dial.value) + 1}, ${label}: ${r.plaintext}`;
  els.signal.textContent = noisy && motionOn() ? addStatic(r.plaintext, clamp01(r.score)) : r.plaintext;
}

function addStatic(text, score) {
  const keep = 0.35 + score * 0.65; // a weak signal stays fuzzy, a strong one comes through
  let out = '';
  for (const ch of text) out += ch === ' ' || Math.random() < keep ? ch : NOISE[(Math.random() * NOISE.length) | 0];
  return out;
}

let staticTimer = null;
function startStatic() { stopStatic(); staticTimer = setInterval(() => drawSignal(true), 90); }
function stopStatic() { clearInterval(staticTimer); staticTimer = null; }

const clamp01 = (n) => Math.max(0, Math.min(1, Number(n) || 0));
updateCount();
drawPlan();
drawSignal();
els.run.disabled = false;
