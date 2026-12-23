import { cleanUsername, fetchRepos } from '../utils/github.js';

const makeChip = (repo) => {
  const chip = document.createElement('span');
  chip.className = 'repo-chip';
  const dot = document.createElement('span');
  dot.className = 'repo-dot';
  chip.append(dot, repo.language ? `${repo.name} · ${repo.language}` : repo.name);
  return chip;
};

export const initRepoFetcher = () => {
  const input = document.getElementById('githubUsername');
  const button = document.getElementById('fetchReposBtn');
  const error = document.getElementById('repoError');
  const wrap = document.getElementById('reposWrap');
  const chips = document.getElementById('repoChips');

  let repos = [];
  let loadedFor = '';
  let latest = 0;

  const show = (nextRepos, username) => {
    repos = nextRepos;
    loadedFor = username;
    chips.replaceChildren(...repos.map(makeChip));
    wrap.classList.toggle('hidden', repos.length === 0);
  };

  const load = async (username) => {
    const mine = ++latest; // a slow answer for an earlier name must not replace a newer one
    error.textContent = '';
    show([], '');
    if (!username) {
      error.textContent = 'Enter a GitHub username.';
      return;
    }

    button.disabled = true;
    button.textContent = 'Fetching...';
    try {
      const loaded = await fetchRepos(username);
      if (mine !== latest) return;
      show(loaded, username);
      if (!repos.length) error.textContent = 'This account has no public projects of its own.';
    } catch (problem) {
      if (mine === latest) error.textContent = problem.message;
    } finally {
      if (mine === latest) {
        button.disabled = false;
        button.textContent = 'Fetch repos';
      }
    }
  };

  const loadTyped = () => load(cleanUsername(input.value));
  button.addEventListener('click', loadTyped);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    loadTyped();
  });
  input.addEventListener('input', () => {
    if (loadedFor && cleanUsername(input.value) !== loadedFor) show([], '');
  });

  return {
    /** Loads them first if needed, so one person's projects never end up in another's message. */
    getRepos: async () => {
      const username = cleanUsername(input.value);
      if (!username) return { repos: [], problem: '' };
      if (loadedFor !== username) await load(username);
      return { repos, problem: repos.length ? '' : error.textContent };
    }
  };
};
