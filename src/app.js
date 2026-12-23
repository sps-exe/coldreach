import { analyzeWithGemini, generateWithGemini } from './utils/gemini.js';
import { analyzeLocally, checkVersion, draftLocally, rankRepos } from './utils/drafts.js';
import { getApiKey, initSettings } from './components/settings.js';
import { initRepoFetcher } from './components/repoFetcher.js';
import { renderOutput } from './components/outputRenderer.js';

const $ = (id) => document.getElementById(id);
const value = (id) => $(id).value.trim();

// Early versions kept these in localStorage. Remove what they left behind.
try {
  ['cr_api_key', 'cr_github', 'cr_college', 'cr_degree'].forEach((key) => localStorage.removeItem(key));
} catch {
  // storage is blocked, so there is nothing to remove
}

const repoFetcher = initRepoFetcher();
initSettings();

let platform = 'LinkedIn DM';
let repoKeywords = [];
const chosenByUser = new Set();   // purpose and platform, once the user has picked them
const autoFilled = new Map();     // field id -> the value auto-fill put there

const setPlatform = (next) => {
  platform = next;
  $('platformToggle').querySelectorAll('.toggle-btn').forEach((button) => {
    const active = button.dataset.platform === next;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  });
};

const updateCustomPurpose = () => {
  $('customPurposeWrap').classList.toggle('hidden', $('purpose').value !== 'Custom...');
};

const setPurpose = (suggestion) => {
  if (!suggestion) return;
  const known = [...$('purpose').options].find((option) => option.value.toLowerCase() === suggestion.toLowerCase());
  $('purpose').value = known ? known.value : 'Custom...';
  if (!known) $('customPurpose').value = suggestion;
  updateCustomPurpose();
};

const showFeedback = (id, text, kind) => {
  $(id).textContent = text;
  $(id).className = `field-feedback ${kind}`;
};

const withBusyButtons = async (buttons, label, task) => {
  const before = buttons.map((button) => button.textContent);
  buttons.forEach((button) => { button.disabled = true; button.textContent = label; });
  try {
    await task();
  } finally {
    buttons.forEach((button, i) => { button.disabled = false; button.textContent = before[i]; });
  }
};

/** Uses Gemini when there is a key. `notice` tells the user when they are not getting AI output. */
const withFallback = async (useGemini, useTemplates) => {
  const apiKey = getApiKey();
  if (!apiKey) return { data: useTemplates(), notice: 'without AI. Add a Gemini key in Settings for better results.' };
  try {
    return { data: await useGemini(apiKey), notice: '' };
  } catch (error) {
    if (!error.busy) throw error;
    return { data: useTemplates(), notice: `without AI. ${error.message}` };
  }
};


// --- Job post ---

const analyze = async () => {
  const text = value('opportunityText');
  if (!text) {
    showFeedback('analysisStatus', 'Paste a job post or brief first.', 'warn');
    return;
  }

  try {
    const { data, notice } = await withFallback((key) => analyzeWithGemini(key, text), () => analyzeLocally(text));

    // What the user typed stays. What an earlier job post filled in is replaced.
    const fill = (id, suggestion) => {
      if (value(id) && value(id) !== autoFilled.get(id)) return;
      $(id).value = typeof suggestion === 'string' ? suggestion.trim() : '';
      autoFilled.set(id, $(id).value);
    };
    fill('skill', data.suggested_skill);
    fill('recipientTitle', data.recipient_title);
    fill('recipientCompany', data.recipient_company);
    fill('context', data.context_clue);
    fill('extraNotes', data.extra_notes);
    if (!chosenByUser.has('purpose')) setPurpose(data.suggested_purpose);
    if (!chosenByUser.has('platform') && data.suggested_platform) setPlatform(/email/i.test(data.suggested_platform) ? 'Email' : 'LinkedIn DM');
    repoKeywords = Array.isArray(data.repo_focus_keywords) ? data.repo_focus_keywords : [];

    if (!Object.values(data).some((found) => found?.length)) {
      showFeedback('analysisStatus', 'Nothing to fill in was found. Please fill in the fields yourself.', 'warn');
      return;
    }
    showFeedback('analysisStatus', notice ? `Filled in ${notice}` : 'Filled in. Check the fields before you generate.', notice ? 'warn' : 'success');
  } catch (error) {
    showFeedback('analysisStatus', error.message, 'error');
  }
};


// --- Messages ---

const REQUIRED = ['senderName', 'skill', 'recipientName', 'recipientCompany'];

const missingField = () => {
  const required = $('purpose').value === 'Custom...' ? [...REQUIRED, 'customPurpose'] : REQUIRED;
  return required.find((id) => !value(id));
};

const readForm = (repos) => {
  const input = {
    senderName: value('senderName'),
    college: value('college'),
    degree: value('degree'),
    skill: value('skill'),
    recipientName: value('recipientName'),
    recipientTitle: value('recipientTitle'),
    recipientCompany: value('recipientCompany'),
    purpose: $('purpose').value === 'Custom...' ? value('customPurpose') : $('purpose').value,
    platform,
    context: value('context'),
    extraNotes: value('extraNotes'),
    opportunityText: value('opportunityText')
  };
  return { ...input, rankedRepos: rankRepos(repos, { ...input, keywords: repoKeywords }).slice(0, 10) };
};

const problemsIn = (data, input) => data.versions
  .map((version) => ({ label: version.label, issues: checkVersion(version, input.platform) }));

const generateChecked = async (apiKey, input) => {
  const failing = (data) => problemsIn(data, input).filter((result) => result.issues.length);
  const first = await generateWithGemini(apiKey, input);
  if (!failing(first).length) return first;
  // One more try, told exactly what was wrong. The first answer is kept unless the second is better.
  const second = await generateWithGemini(apiKey, { ...input, previous_issues: failing(first) }).catch(() => first);
  return failing(second).length < failing(first).length ? second : first;
};

const generate = async () => {
  showFeedback('globalError', '', 'error');

  const missing = missingField();
  if (missing) {
    showFeedback('globalError', `Fill in "${document.querySelector(`label[for="${missing}"]`).textContent}" first.`, 'error');
    $(missing).focus();
    return;
  }

  try {
    const { repos, problem } = await repoFetcher.getRepos();
    const input = readForm(repos);
    const { data, notice } = await withFallback((key) => generateChecked(key, input), () => draftLocally(input));
    renderOutput(data, { platform: input.platform, checks: problemsIn(data, input), notice, repoProblem: problem });
  } catch (error) {
    showFeedback('globalError', error.message, 'error');
    $('globalError').scrollIntoView({ block: 'center' });
  }
};

const generateBusy = () => withBusyButtons([$('generateBtn'), $('regenerateBtn')], 'Writing...', generate);


$('platformToggle').addEventListener('click', (event) => {
  const button = event.target.closest('.toggle-btn');
  if (!button) return;
  chosenByUser.add('platform');
  setPlatform(button.dataset.platform);
});
$('purpose').addEventListener('change', () => {
  chosenByUser.add('purpose');
  updateCustomPurpose();
});
$('analyzeOpportunityBtn').addEventListener('click', () => withBusyButtons([$('analyzeOpportunityBtn')], 'Reading...', analyze));
$('regenerateBtn').addEventListener('click', generateBusy);
$('outreachForm').addEventListener('submit', (event) => {
  event.preventDefault();
  generateBusy();
});
updateCustomPurpose();
