// The key lives only in this variable, so it is gone when the tab closes or reloads.
let apiKey = '';

export const getApiKey = () => apiKey;

export const initSettings = () => {
  const trigger = document.getElementById('settingsTrigger');
  const overlay = document.getElementById('settingsOverlay');
  const panel = document.getElementById('settingsPanel');
  const input = document.getElementById('settingsApiKey');
  const page = document.querySelector('.app-shell');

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
  document.getElementById('settingsClose').addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.inert) close();
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    apiKey = input.value.trim();
    trigger.classList.toggle('has-key', Boolean(apiKey));
    trigger.setAttribute('aria-label', apiKey ? 'Settings, Gemini key added' : 'Settings');
    close();
  });
};
