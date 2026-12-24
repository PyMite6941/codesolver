// The Text / Image / Video / Audio headers. A file is read into the same text box that typing
// uses, so she can check it and fix misread letters before scanning.
import { cleanCiphertext } from './sanitize.js';
import { readMedia, checkFile } from './media/read-media.js';
import { readAudio, checkAudio } from './media/read-audio.js';

export const KIND_NAMES = { photo: 'an image', video: 'a video', audio: 'a sound' };
const ACCEPT = { photo: 'image/*', video: 'video/*', audio: 'audio/*,video/*' };

const $ = (sel) => document.querySelector(sel);

export function bindMediaInput({ settings, save, workers, onBusy, say }) {
  const els = {
    panel: $('#media'), label: $('#media-label'), file: $('#media-file'), status: $('#media-status'),
    photo: $('#photo-preview'), video: $('#video-preview'), audio: $('#audio-forwards'),
    audioTools: $('#audio-tools'), backwards: $('#audio-backwards'), picture: $('#audio-picture'), cancel: $('#media-cancel'),
    cipher: $('#ciphertext'), cipherLabel: $('#ciphertext-label'), cipherHelp: $('#ciphertext-help'),
  };
  const radios = [...document.querySelectorAll('input[name="input"]')];
  let reading = null; // the AbortController of the read in progress
  let url = null, backwardsUrl = null;

  function setReading(controller) {
    reading = controller;
    els.cancel.hidden = !controller;
    els.cipher.readOnly = Boolean(controller);
    onBusy();
  }

  function clearPreview() {
    els.photo.hidden = els.video.hidden = els.audioTools.hidden = true;
    els.photo.removeAttribute('src');
    for (const player of [els.video, els.audio, els.backwards]) {
      if (player.hasAttribute('src')) { player.removeAttribute('src'); player.load(); }
    }
    els.picture.replaceChildren();
    if (url) URL.revokeObjectURL(url);
    if (backwardsUrl) URL.revokeObjectURL(backwardsUrl);
    url = backwardsUrl = null;
  }

  function cancel() {
    reading?.abort();
    if (reading) setReading(null);
  }

  function show() {
    const kind = settings.input;
    radios.forEach((r) => { r.checked = r.value === kind; });
    els.panel.hidden = kind === 'text';
    els.label.textContent = `> choose ${KIND_NAMES[kind]}`;
    els.file.accept = ACCEPT[kind] ?? '';
    els.cipherLabel.textContent = kind === 'text' ? '> paste the coded signal' : '> check what was read';
    els.cipherHelp.textContent = kind === 'text' ? 'Exactly as you found it. Letters, numbers, or dots and dashes.'
      : kind === 'audio' ? 'Morse beeps show up here. Heard or seen something else? Type it in.'
      : 'Compare this with the picture and fix anything misread. One missing letter can hide the answer.';
  }

  function showSound({ morse, backwards, picture }) {
    backwardsUrl = URL.createObjectURL(backwards);
    els.backwards.src = backwardsUrl;
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', 'Picture of the sound: pitch over time');
    els.picture.replaceChildren(picture);
    els.audioTools.hidden = false;
    if (morse) els.cipher.value = morse;
    els.status.textContent = morse ? 'Morse code found. Check it below, then start scanning.'
      : 'No Morse code found. Listen to it backwards and look at the sound picture, then type any code you find below.';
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
      if (kind === 'audio') checkAudio(file); else checkFile(kind, file);
      url = URL.createObjectURL(file);
      els[kind].src = url;
      els[kind].hidden = false;
      say(`Reading ${KIND_NAMES[kind]}.`);
      const options = {
        workers: workers(), signal: controller.signal,
        onStatus: (s) => { if (reading === controller) els.status.textContent = s; },
      };
      if (kind === 'audio') {
        const sound = await readAudio(file, options);
        if (reading !== controller) return;
        showSound(sound);
        return;
      }
      const text = await readMedia(kind, file, options);
      if (reading !== controller) return; // she picked something else meanwhile
      const clean = cleanCiphertext(text).text;
      if (/[a-z0-9]/i.test(clean)) {
        els.cipher.value = clean;
        els.status.textContent = 'Done. Check the text below, then start scanning.';
      } else {
        els.status.textContent = `No letters or numbers found in ${kind === 'photo' ? 'that image' : 'that video'}. Try a sharper, straighter one, or type the code below.`;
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
