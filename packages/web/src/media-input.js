// The Text / Photo / Video switch. A photo or video is read into the same text box that typing
// uses, so she can check it and fix misread letters before scanning.
import { cleanCiphertext } from './sanitize.js';
import { readMedia, checkFile } from './media/read-media.js';

const $ = (sel) => document.querySelector(sel);

export function bindMediaInput({ settings, save, workers, onBusy, say }) {
  const els = {
    panel: $('#media'), label: $('#media-label'), file: $('#media-file'), status: $('#media-status'),
    photo: $('#photo-preview'), video: $('#video-preview'), cancel: $('#media-cancel'),
    cipher: $('#ciphertext'), cipherLabel: $('#ciphertext-label'), cipherHelp: $('#ciphertext-help'),
  };
  const radios = [...document.querySelectorAll('input[name="input"]')];
  let reading = null; // the AbortController of the read in progress
  let url = null;

  function setReading(controller) {
    reading = controller;
    els.cancel.hidden = !controller;
    els.cipher.readOnly = Boolean(controller);
    onBusy();
  }

  function clearPreview() {
    els.photo.hidden = els.video.hidden = true;
    els.photo.removeAttribute('src');
    if (els.video.hasAttribute('src')) { els.video.removeAttribute('src'); els.video.load(); }
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  function cancel() {
    reading?.abort();
    if (reading) setReading(null);
  }

  function show() {
    const kind = settings.input;
    radios.forEach((r) => { r.checked = r.value === kind; });
    els.panel.hidden = kind === 'text';
    els.label.textContent = `> choose a ${kind}`;
    els.file.accept = kind === 'photo' ? 'image/*' : 'video/*';
    els.cipherLabel.textContent = kind === 'text' ? '> paste the coded signal' : '> check what was read';
    els.cipherHelp.textContent = kind === 'text' ? 'Exactly as you found it. Spaces and punctuation are fine.'
      : 'Compare this with the picture and fix any wrong letters. One missing letter can hide the answer.';
  }

  radios.forEach((r) => r.addEventListener('change', () => {
    cancel();
    clearPreview();
    els.file.value = '';
    els.status.textContent = '';
    settings.input = r.value;
    save();
    show();
  }));

  els.cancel.addEventListener('click', () => { cancel(); els.status.textContent = 'Cancelled.'; });

  els.file.addEventListener('change', async () => {
    const file = els.file.files[0], kind = settings.input;
    if (!file) return;
    cancel();
    clearPreview();
    const controller = new AbortController();
    setReading(controller);
    try {
      checkFile(kind, file);
      url = URL.createObjectURL(file);
      els[kind].src = url;
      els[kind].hidden = false;
      say(`Reading the ${kind}.`);
      const text = await readMedia(kind, file, {
        workers: workers(), signal: controller.signal,
        onStatus: (s) => { if (reading === controller) els.status.textContent = s; },
      });
      if (reading !== controller) return; // she picked something else meanwhile
      const clean = cleanCiphertext(text).text;
      if (/[a-z]/i.test(clean)) {
        els.cipher.value = clean;
        els.status.textContent = 'Done. Check the text below, then start scanning.';
      } else {
        els.status.textContent = `No letters found in that ${kind}. Try a sharper, straighter one, or type the code below.`;
      }
    } catch (err) {
      if (reading !== controller) return;
      els.status.textContent = err?.message || 'Something went wrong while reading that file.';
    } finally {
      if (reading === controller) setReading(null);
    }
  });

  show();
  return { get busy() { return reading !== null; } };
}
