import { $ } from '../utils/dom.js';
import { countAsks, countWords } from '../utils/drafts.js';

export const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const copyButton = (label, text, className = 'button quiet') => {
  const button = element('button', className, label);
  button.type = 'button';
  let timer;
  button.addEventListener('click', async () => {
    const copied = await navigator.clipboard?.writeText(text).then(() => true, () => false);
    button.textContent = copied ? 'Copied' : 'Could not copy. Select the text instead.';
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = label; }, copied ? 1500 : 4000);
  });
  return button;
};

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Navy when every check passed, red when something needs fixing. */
export const postmark = (message, issues) => {
  const mark = element('div', `postmark${issues.length ? ' bad' : ''}`);
  const wordCount = plural(countWords(message), 'word');
  const askCount = plural(countAsks(message), 'ask');
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', `Postmark: ${wordCount}, ${askCount}`);
  mark.innerHTML = `<svg viewBox="0 0 132 84" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M2 26q8-7 16 0t16 0 16 0M2 38q8-7 16 0t16 0 16 0M2 50q8-7 16 0t16 0 16 0M2 62q8-7 16 0t16 0 16 0"/>
    <circle cx="90" cy="42" r="40" class="paper"/><circle cx="90" cy="42" r="35" stroke-width="1"/>
    <g class="mark-text"><text x="90" y="39" class="count">${countWords(message)}</text><text x="90" y="53">${wordCount.split(' ')[1]}</text><text x="90" y="67">${askCount}</text></g></svg>`;
  return mark;
};

const messageCard = (version, isEmail, issues) => {
  const card = element('article', 'letter');
  const head = element('div', 'letter-head');
  head.append(element('h3', '', version.label), postmark(version.message, issues));
  card.append(head);

  // LinkedIn messages have no subject line.
  if (isEmail) {
    const row = element('p', 'subject', 'Subject: ');
    row.append(element('strong', '', version.subject));
    card.append(row);
  }

  const why = element('details', 'why');
  why.append(element('summary', '', 'Why this can work'), element('p', '', version.why_it_works));

  card.append(
    element('p', 'message-body', version.message),
    element('p', `checks${issues.length ? ' error' : ''}`, issues.length
      ? `Fix before you send: ${issues.join(', ')}.`
      : 'Checked: short enough, one ask, no buzzwords.'),
    copyButton(isEmail ? 'Copy subject and message' : 'Copy message', isEmail ? `${version.subject}\n\n${version.message}` : version.message, 'button primary'),
    why
  );
  return card;
};

const followUp = (entry) => {
  const item = element('div', 'followup');
  item.append(element('h4', '', entry.label), element('p', 'message-body', entry.message), copyButton('Copy', entry.message));
  return item;
};

const listOf = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

const fillList = (id, items) => $(id).replaceChildren(...listOf(items).map((text) => element('li', '', text)));

const showProjects = (projects, chosen, problem) => {
  $('projectRow').classList.toggle('hidden', !projects.length);
  $('projectPick').replaceChildren(
    ...projects.map((repo) => new Option(repo.name, repo.name, false, repo.name === chosen?.name)),
    new Option('No project', '', false, !projects.some((repo) => repo.name === chosen?.name))
  );
  $('projectWhy').textContent = (chosen?.name && chosen.reason) || '';
  $('projectNote').textContent = problem ? `No project was used. ${problem}` : '';
};

export const renderOutput = (data, { input, checks, notice, projects, projectProblem, example }) => {
  const isEmail = input.platform === 'Email';
  $('outputTitle').textContent = `${data.versions.length === 3 ? 'Three' : data.versions.length} ${example ? 'example ' : ''}messages${input.recipientCompany ? ` for ${input.recipientCompany}` : ''}`;
  $('outputLimit').textContent = isEmail ? 'These are emails, 120 words at most.' : 'These are LinkedIn messages, 80 words at most.';
  $('outputNotice').textContent = notice;
  $('staleNotice').textContent = '';
  $('newPostBtn').textContent = example ? 'Now use my own details' : 'Change the job post';
  showProjects(projects, data.chosen_repo, projectProblem);

  $('messageCards').replaceChildren(...data.versions.map((version, i) => messageCard(version, isEmail, checks[i])));

  const followUps = listOf(data.follow_ups);
  $('followUpsWrap').classList.toggle('hidden', !followUps.length);
  $('followUpsList').replaceChildren(...followUps.map(followUp));

  fillList('tipsList', data.personalization_tips);
  fillList('warningsList', data.avoid);

  $('outputSection').classList.remove('hidden');
  $('outputTitle').focus({ preventScroll: true });
  $('outputSection').scrollIntoView({ block: 'start' }); // smooth in the stylesheet, unless reduced motion is on
};
