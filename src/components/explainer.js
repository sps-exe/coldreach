import { checkVersion, markParts, readPost, typicalMessage } from '../utils/drafts.js';
import { element, postmark } from './outputRenderer.js';
import { $ } from '../utils/dom.js';

const PARTS = { role: 'The role', company: 'The company', work: 'The work', skills: 'Skills they want' };
const NAMES = Object.keys(PARTS);

const marked = (text, parts) => markParts(text, parts).map((piece) => {
  if (!piece.name) return piece.text;
  const mark = element('mark', `part-${piece.name}`, piece.text);
  mark.dataset.number = NAMES.indexOf(piece.name) + 1; // drawn by the stylesheet, so it is never copied
  return mark;
});

const namesIn = (text, parts) => new Set(markParts(text, parts).map((piece) => piece.name));

const showPost = (data, input) => {
  const { role, task, skills } = readPost(input.opportunityText);
  // The longest part goes first, so a skill inside it does not split it.
  const wanted = [
    { name: 'work', values: [task] }, { name: 'role', values: [role] },
    { name: 'company', values: [input.recipientCompany] }, { name: 'skills', values: skills }
  ];
  const inPost = namesIn(input.opportunityText, wanted);
  const parts = wanted.filter((part) => inPost.has(part.name));
  $('howPost').classList.toggle('hidden', !parts.length);

  $('howSource').replaceChildren(...marked(input.opportunityText, parts));
  const show = (index) => {
    const { message } = data.versions[index];
    [...$('howPick').children].forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    $('howMessage').replaceChildren(...marked(message, parts));
    const inMessage = namesIn(message, parts);
    $('howParts').replaceChildren(...NAMES.map((name) => {
      const result = !inPost.has(name) ? 'not found in this post' : inMessage.has(name) ? 'used in this message' : 'found, but left out of this message';
      const item = element('li', inPost.has(name) ? `part-${name}` : 'missing');
      item.append(element('strong', '', PARTS[name]), `: ${result}`);
      return item;
    }));
  };
  $('howPick').replaceChildren(...data.versions.map((version, i) => {
    const button = element('button', '', version.label);
    button.type = 'button';
    button.addEventListener('click', () => show(i));
    return button;
  }));
  show(0);
};

const showRanking = (ranked, chosen) => {
  $('howProjects').classList.toggle('hidden', !ranked.length);
  const top = ranked.slice(0, 3);
  const picked = ranked.find((repo) => repo.name === chosen?.name);
  if (picked && !top.includes(picked)) top.push(picked);
  const most = Math.max(1, ranked[0]?.fit_score || 0);
  $('howRanking').replaceChildren(...top.map((repo) => {
    const item = element('li', repo === picked ? 'chosen' : '');
    const bar = element('span', 'bar');
    bar.style.width = `${(repo.fit_score / most) * 100}%`;
    const why = [
      repo.strong.length && `${repo.strong.join(', ')}: ${repo.strong.length} × 3`,
      repo.weak.length && `${repo.weak.slice(0, 6).join(', ')}${repo.weak.length > 6 ? ' and more' : ''}: ${repo.weak.length} × 1`,
      repo.description && 'description: 0.5',
      repo.stars && `stars: ${Math.min(2, repo.stars) / 2}`
    ].filter(Boolean).join(' + ');
    const name = element('strong', '', repo.name);
    if (repo === picked) name.append(' ', element('em', '', 'used'));
    item.append(name, element('span', 'points', `${repo.fit_score} points`), bar, element('span', 'field-note', why || 'Nothing in common with the post.'));
    return item;
  }));
};

const showTypical = (input) => {
  const typical = typicalMessage(input);
  const issues = checkVersion(typical, input.platform);
  $('howStamp').replaceChildren(postmark(typical.message, issues));
  $('howTypical').textContent = typical.message;
  $('howFailed').replaceChildren(...issues.map((issue) => element('li', '', issue.replace(/^./, (letter) => letter.toUpperCase()))));
};

export const renderExplanation = (data, input, ranked) => {
  showPost(data, input);
  showRanking(ranked, data.chosen_repo);
  showTypical(input);
  // Steps without anything to show are left out, so the numbers are given last.
  $('howSection').querySelectorAll(':scope > div:not(.hidden) h3 span').forEach((number, i) => {
    number.textContent = `${i + ($('howPost').classList.contains('hidden') ? 1 : 2)}. `;
  });
};
