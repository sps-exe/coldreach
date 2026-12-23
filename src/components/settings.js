import { $ } from '../utils/dom.js';

// The key lives only in this variable, so it is gone when the tab closes or reloads.
let apiKey = '';

export const getApiKey = () => apiKey;

export const initSettings = () => {
  const trigger = $('settingsTrigger');
  const overlay = $('settingsOverlay');
  const panel = $('settingsPanel');
  const input = $('settingsApiKey');
  const page = document.querySelector('.page');

  const open = () => {
    input.value = apiKey;
    overlay.classList.remove('hidden');
    panel.classList.add('open');
    panel.inert = false;
    page.inert = true;
    input.focus();
  };

  const close = () => {
    overlay.classList.add('hidden');
    panel.classList.remove('open');
    panel.inert = true;
    page.inert = false;
    trigger.focus();
  };

  trigger.addEventListener('click', open);
  overlay.addEventListener('click', close);
  $('settingsClose').addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.inert) close();
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    apiKey = input.value.trim();
    trigger.textContent = apiKey ? 'Gemini is on' : 'Settings';
    close();
  });
};
