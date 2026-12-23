const $ = (id) => document.getElementById(id);

const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

const copyButton = (label, text, className = 'button ghost-sm') => {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', async () => {
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
    button.textContent = copied ? 'Copied' : 'Copy failed';
    setTimeout(() => { button.textContent = label; }, 1200);
  });
  return button;
};

const messageCard = (version, isEmail) => {
  const card = element('article', 'message-card');
  card.append(element('span', 'version-badge', version.label));

  // LinkedIn messages have no subject line.
  if (isEmail) {
    const row = element('div', 'subject-row');
    const copy = copyButton('Copy', version.subject);
    copy.classList.add('subject-copy');
    row.append(element('p', 'subject-text', version.subject), copy);
    card.append(row, element('hr', 'card-divider'));
  }

  const why = element('details', 'why-toggle');
  why.append(element('summary', 'why-header', 'Why this works'), element('p', 'why-content', version.why_it_works));

  card.append(
    element('p', 'message-body', version.message),
    copyButton(isEmail ? 'Copy subject + message' : 'Copy message', isEmail ? `${version.subject}\n\n${version.message}` : version.message, 'button ghost'),
    why
  );
  return card;
};

const followUp = (entry) => {
  const item = element('div', 'followup-item');
  item.append(
    element('p', 'followup-label', entry.label),
    element('p', 'followup-body', entry.message),
    copyButton('Copy follow-up', entry.message)
  );
  return item;
};

const listOf = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

const fillList = (id, items) => $(id).replaceChildren(...listOf(items).map((text) => element('li', '', text)));

export const renderOutput = (data, { platform, checks, notice, repoProblem }) => {
  $('outputNotice').textContent = [
    notice && `Written from templates, ${notice}`,
    repoProblem && `No project was used: ${repoProblem}`
  ].filter(Boolean).join(' ');

  const repo = data.chosen_repo?.name;
  $('repoBanner').classList.toggle('hidden', !repo);
  $('repoBanner').textContent = repo ? `Project used: ${repo}. ${data.chosen_repo.reason || ''}` : '';

  $('messageCards').replaceChildren(...data.versions.map((version) => messageCard(version, platform === 'Email')));

  const followUps = listOf(data.follow_ups);
  $('followUpsWrap').classList.toggle('hidden', !followUps.length);
  $('followUpsList').replaceChildren(...followUps.map(followUp));

  fillList('tipsList', data.personalization_tips);
  fillList('warningsList', data.avoid);
  fillList('qaList', checks.map(({ label, issues }) => `${label}: ${issues.join(', ') || 'passed'}`));

  // Templates give the same text every time, so asking again would do nothing.
  $('regenerateBtn').classList.toggle('hidden', Boolean(notice));

  $('outputSection').classList.remove('hidden');
  requestAnimationFrame(() => $('outputSection').classList.add('show'));
  $('outputSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
};
