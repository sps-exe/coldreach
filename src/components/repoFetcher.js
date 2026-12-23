import { cleanUsername, fetchRepos } from '../utils/github.js';
import { $ } from '../utils/dom.js';

export const initRepoFetcher = () => {
  const input = $('githubUsername');
  const status = $('repoStatus');
  const hint = status.textContent;

  let repos = [];
  let problem = '';
  let loadedFor = '';
  let running = null; // { username, done } while GitHub is being asked

  const say = (text, kind = '') => {
    status.textContent = text || hint;
    status.className = `field-note ${kind}`;
  };

  const show = (nextRepos, username, note) => {
    repos = nextRepos;
    problem = '';
    loadedFor = username;
    say(note);
  };

  const load = async (username) => {
    const mine = { username };
    running = mine; // a slow answer for an earlier name must not replace a newer one
    show([], '', 'Looking up your projects...');
    try {
      const loaded = await fetchRepos(username);
      if (running !== mine) return;
      show(loaded, username, `Found ${loaded.length} public project${loaded.length === 1 ? '' : 's'}.`);
      if (!loaded.length) problem = 'This account has no public projects of its own.';
    } catch (error) {
      if (running === mine) problem = error.message;
    }
    if (running !== mine) return;
    running = null;
    if (problem) say(problem, 'error');
  };

  const start = (username) => {
    if (running?.username === username) return running.done;
    const done = load(username);
    running.done = done;
    return done;
  };

  // Ask as soon as the field is left, so the projects are usually ready before the button is pressed.
  input.addEventListener('change', () => {
    const username = cleanUsername(input.value);
    if (username && username !== loadedFor) start(username);
  });
  input.addEventListener('input', () => {
    running = null;
    show([], '', '');
  });

  return {
    show,
    /** Loads them first if needed, so one person's projects never end up in another's message. */
    getRepos: async () => {
      const username = cleanUsername(input.value);
      if (!username) return { repos: [], problem: '' };
      if (loadedFor !== username) await start(username);
      return { repos, problem };
    }
  };
};
