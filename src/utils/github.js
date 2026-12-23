/** Accepts "octocat", "@octocat" or a profile link. */
export const cleanUsername = (text) => text.trim()
  .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
  .replace(/^@/, '')
  .split('/')[0];

export const fetchRepos = async (username) => {
  const endpoint = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`;

  let response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: 'application/vnd.github+json'
      }
    });
  } catch {
    throw new Error('Network error while fetching GitHub repositories.');
  }

  if (response.status === 404) {
    throw new Error('GitHub user not found. Check the username.');
  }

  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub allows 60 lookups an hour without signing in, and that limit is reached. Try again later.');
  }

  if (!response.ok) {
    throw new Error(`GitHub API error (${response.status}).`);
  }

  const data = await response.json().catch(() => null);

  if (!Array.isArray(data)) {
    throw new Error('GitHub sent an answer that could not be read. Try again.');
  }

  return data
    .filter((repo) => repo && repo.fork !== true)
    .map((repo) => ({
      name: repo.name || '',
      url: repo.html_url || '',
      description: repo.description || '',
      language: repo.language || '',
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stars: Number(repo.stargazers_count || 0)
    }));
};
