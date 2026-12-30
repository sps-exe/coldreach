import { analyzeWithGemini, generateWithGemini } from './utils/gemini.js';
import { analyzeLocally, checkVersion, draftLocally, rankRepos, readPost } from './utils/drafts.js';
import { getApiKey, initSettings } from './components/settings.js';
import { initRepoFetcher } from './components/repoFetcher.js';
import { renderOutput } from './components/outputRenderer.js';
import { renderExplanation } from './components/explainer.js';
import { EXAMPLE, EXAMPLE_REPOS } from './example.js';
import { $ } from './utils/dom.js';

const value = (id) => $(id).value.trim();

// Early versions kept these in localStorage. Remove what they left behind.
try {
  ['cr_api_key', 'cr_github', 'cr_college', 'cr_degree'].forEach((key) => localStorage.removeItem(key));
} catch {
  // storage is blocked, so there is nothing to remove
}

const repoFetcher = initRepoFetcher();
initSettings();

const form = $('outreachForm');
const DEFAULT_PURPOSE = $('purpose').value;
const DEFAULT_PLATFORM = 'LinkedIn DM';

let platform = DEFAULT_PLATFORM;
let repoKeywords = [];
let readByGemini = '';            // the job post Gemini has already read
let pickedProject = null;         // null: best match, '': no project, otherwise a repo name
const chosenByUser = new Set();   // purpose and platform, once the user has picked them
const autoFilled = new Map();     // field id -> the value auto-fill put there

const setPlatform = (next) => {
  platform = next;
  $('platformToggle').querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.platform === next);
  });
};

const updateCustomPurpose = () => {
  $('customPurposeWrap').classList.toggle('hidden', $('purpose').value !== 'Custom...');
};

const setPurpose = (suggestion) => {
  const known = [...$('purpose').options].find((option) => option.value.toLowerCase() === suggestion.toLowerCase());
  $('purpose').value = known ? known.value : 'Custom...';
  $('customPurpose').value = known ? '' : suggestion;
  updateCustomPurpose();
};

const clearError = () => {
  $('formError').textContent = '';
  form.querySelectorAll('[aria-invalid]').forEach((input) => {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-errormessage');
  });
};

/** Shows the problem next to its field, and brings that field on screen. */
const showError = (text, id) => {
  const input = id && $(id);
  if (input) input.closest('.field').append($('formError'));
  else $('generateBtn').parentElement.before($('formError'));
  $('formError').textContent = text;
  if (!input) {
    $('formError').scrollIntoView({ block: 'center' });
    return;
  }
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-errormessage', 'formError');
  const details = input.closest('details');
  if (details) details.open = true;
  input.focus({ preventScroll: true });
  input.scrollIntoView({ block: 'center' });
};


// --- Job post ---

const joinWords = (list) => list.join(', ').replace(/, ([^,]*)$/, ' and $1');

const showFound = () => {
  const text = value('opportunityText');
  const { role, skills } = readPost(text);
  const company = value('recipientCompany');
  const what = [role, company].filter(Boolean).join(' at ');
  const found = [what, skills.length > 0 && `they want ${joinWords(skills.slice(0, 4))}`].filter(Boolean).join('; ');
  $('foundNote').textContent = !text ? '' : found
    ? `Found: ${found}. Wrong? Change it under “Add details”.`
    : 'No company or skills found in this text. You can add them under “Add details”.';
};

/** What the user typed or picked stays. What an earlier job post filled in is replaced. */
const useReading = (data) => {
  const fill = (id, suggestion) => {
    if (value(id) && value(id) !== autoFilled.get(id)) return;
    $(id).value = typeof suggestion === 'string' ? suggestion.trim() : '';
    autoFilled.set(id, $(id).value);
  };
  fill('recipientCompany', data.recipient_company);
  fill('recipientTitle', data.recipient_title);
  fill('context', data.context_clue);
  fill('extraNotes', data.extra_notes);
  if (!chosenByUser.has('purpose')) setPurpose(data.suggested_purpose || DEFAULT_PURPOSE);
  if (!chosenByUser.has('platform')) setPlatform(/email/i.test(data.suggested_platform) ? 'Email' : DEFAULT_PLATFORM);
  repoKeywords = Array.isArray(data.repo_focus_keywords) ? data.repo_focus_keywords : [];
  showFound();
};

const readLocally = () => {
  readByGemini = '';
  pickedProject = null;
  useReading(analyzeLocally(value('opportunityText')));
};

/** The post is already read without AI, so a failure here changes nothing. */
const readWithGemini = async (apiKey) => {
  const text = value('opportunityText');
  if (!text || readByGemini === text) return;
  const data = await analyzeWithGemini(apiKey, text).catch(() => null);
  if (!data || value('opportunityText') !== text) return;
  useReading(data);
  readByGemini = text;
};


// --- Example ---

let beforeExample = null;
let inExample = false;

// Names are left out, because a real person can be called Asha or Priya.
const isExample = () => ['opportunityText', 'githubUsername', 'college'].some((id) => value(id) === EXAMPLE[id]);

const showExampleNote = () => $('exampleNote').classList.toggle('hidden', !isExample());

const formState = () => ({
  fields: Object.fromEntries([...form.elements].filter((input) => input.name).map((input) => [input.id, input.value])),
  chosen: [...chosenByUser],
  platform
});

const useFormState = ({ fields, chosen, platform: nextPlatform }) => {
  for (const [id, text] of Object.entries(fields)) $(id).value = text;
  chosenByUser.clear();
  chosen.forEach((item) => chosenByUser.add(item));
  setPlatform(nextPlatform);
  repoFetcher.show([], '', '');
  clearError();
  readLocally();
  updateCustomPurpose();
};

const formWith = (fields) => ({
  fields: { ...Object.fromEntries(Object.keys(formState().fields).map((id) => [id, ''])), purpose: DEFAULT_PURPOSE, ...fields },
  chosen: [],
  platform: DEFAULT_PLATFORM
});

const startExample = () => {
  if (!isExample()) beforeExample = formState();
  useFormState(formWith(EXAMPLE));
  inExample = true;
  repoFetcher.show(EXAMPLE_REPOS, EXAMPLE.githubUsername, 'Made-up projects, for the example.');
  showExampleNote();
};

const removeExample = () => {
  inExample = false;
  useFormState(beforeExample || formWith({}));
  showExampleNote();
  $('outputSection').classList.add('hidden');
  $('opportunityText').focus();
};


// --- Messages ---

const findMissing = () => {
  if (!value('opportunityText') && !value('recipientCompany')) return ['opportunityText', 'Paste the job post here first. No post? Then add the company under “Add details”.'];
  if (!value('senderName')) return ['senderName', 'Type your name, so the messages can be signed.'];
  if ($('purpose').value === 'Custom...' && !value('customPurpose')) return ['customPurpose', 'Say in a few words what the message is about.'];
  return null;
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
  const ranked = rankRepos(repos, { ...input, keywords: repoKeywords });
  const picked = ranked.filter((repo) => repo.name === pickedProject).map((repo) => ({ ...repo, fit_reason: 'You picked this one.' }));
  return { input: { ...input, rankedRepos: pickedProject === null ? ranked.slice(0, 10) : picked }, ranked };
};

const problemsIn = (data, input) => data.versions.map((version) => checkVersion(version, input.platform));

const generateChecked = async (apiKey, input) => {
  const failing = (data) => problemsIn(data, input)
    .map((issues, i) => ({ label: data.versions[i].label, issues }))
    .filter(({ issues }) => issues.length);
  const first = await generateWithGemini(apiKey, input);
  if (!failing(first).length) return first;
  // One more try, told exactly what was wrong. The first answer is kept unless the second is better.
  const second = await generateWithGemini(apiKey, { ...input, previous_issues: failing(first) }).catch(() => first);
  return failing(second).length < failing(first).length ? second : first;
};

/** Uses Gemini when there is a key. The notice says when the messages come from templates. */
const write = async (apiKey, input) => {
  if (!apiKey) return { data: draftLocally(input), notice: '' };
  try {
    return { data: await generateChecked(apiKey, input), notice: '' };
  } catch (error) {
    if (!error.busy) throw error;
    return { data: draftLocally(input), notice: `${error.message} These messages come from the built-in templates instead.` };
  }
};

let busy = false;
let edits = 0; // counts what the user changes, to notice changes made while messages are being written

const generate = async () => {
  if (busy) return;
  clearError();
  const missing = findMissing();
  if (missing) {
    showError(missing[1], missing[0]);
    return;
  }

  busy = true;
  const editsBefore = edits;
  const button = $('generateBtn');
  const label = button.textContent;
  const buttons = [button, $('exampleBtn'), $('regenerateBtn'), $('projectPick')];
  buttons.forEach((control) => { control.disabled = true; });
  button.textContent = 'Writing...';
  try {
    const apiKey = isExample() ? '' : getApiKey();
    // The short wait keeps the second click of a double-click off the results.
    const [{ repos, problem }] = await Promise.all([
      repoFetcher.getRepos(),
      apiKey && readWithGemini(apiKey),
      new Promise((resolve) => { setTimeout(resolve, 400); })
    ]);
    const { input, ranked } = readForm(repos);
    const { data, notice } = await write(apiKey, input);
    renderOutput(data, { input, checks: problemsIn(data, input), notice, projects: ranked, projectProblem: problem, example: isExample() });
    renderExplanation(data, input, ranked);
    if (edits !== editsBefore) markStale();
    // Templates give the same text every time, so asking again would do nothing.
    $('regenerateBtn').classList.toggle('hidden', !apiKey || Boolean(notice));
    $('templateNote').classList.toggle('hidden', Boolean(apiKey));
  } catch (error) {
    showError(error.message);
  } finally {
    busy = false;
    button.textContent = label;
    buttons.forEach((control) => { control.disabled = false; });
  }
};


$('platformToggle').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  chosenByUser.add('platform');
  edits++;
  setPlatform(button.dataset.platform);
  markStale();
});
$('purpose').addEventListener('change', () => {
  chosenByUser.add('purpose');
  updateCustomPurpose();
});
/** A pasted-over example must not leave its made-up name, college and projects in real messages. */
const dropExampleDetails = () => {
  const post = value('opportunityText');
  const sample = EXAMPLE.opportunityText;
  if (!inExample || post.includes(sample.slice(0, 30)) || post.includes(sample.slice(-30))) return;
  inExample = false;
  for (const [id, text] of Object.entries(EXAMPLE)) {
    if (id !== 'opportunityText' && $(id) && value(id) === text) $(id).value = '';
  }
  pickedProject = null;
  repoFetcher.show([], '', '');
};
$('opportunityText').addEventListener('input', () => {
  dropExampleDetails();
  readLocally();
});
$('recipientCompany').addEventListener('input', showFound);
$('githubUsername').addEventListener('input', () => { pickedProject = null; });

/** Copying a message written for the previous company would be embarrassing. */
function markStale() {
  if (!$('outputSection').classList.contains('hidden')) $('staleNotice').textContent = 'You changed the details, so these messages are out of date. Press “Write three messages” again.';
}
form.addEventListener('input', () => {
  edits++;
  clearError();
  showExampleNote();
  markStale();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  generate();
});
$('regenerateBtn').addEventListener('click', generate);
$('projectPick').addEventListener('change', () => {
  pickedProject = $('projectPick').value;
  generate();
});
$('exampleBtn').addEventListener('click', () => {
  if (busy) return;
  startExample();
  generate();
});
$('removeExampleBtn').addEventListener('click', removeExample);
$('newPostBtn').addEventListener('click', () => {
  if (isExample()) removeExample();
  $('opportunityText').focus({ preventScroll: true });
  form.scrollIntoView({ block: 'start' });
});

// Some browsers put back what was typed before a reload.
readLocally();
showExampleNote();
