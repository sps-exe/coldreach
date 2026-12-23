/** Accepts "octocat", "@octocat" or a profile link. */
export const cleanUsername = (text) => text.trim()
  .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
  .replace(/^@/, '')
  .split(/[/?#]/)[0];

export const fetchRepos = async (username, limit = 8_000) => {
  const endpoint = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`;

  let response;
  let data;
  try {
    response = await fetch(endpoint, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(limit)
    });
    data = await response.json().catch((error) => {
      if (error.name === 'TimeoutError') throw error;
      return null;
    });
  } catch (error) {
    throw new Error(error.name === 'TimeoutError' ? 'GitHub took too long to answer. Try again.' : 'GitHub could not be reached. Check your connection.');
  }

  if (response.status === 404) {
    throw new Error('No GitHub account has this username. Check the spelling.');
  }

  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub allows 60 lookups an hour without signing in, and that limit is reached. Try again later.');
  }

  if (!response.ok) {
    throw new Error(`GitHub could not answer (error ${response.status}). Try again later.`);
  }

  if (!Array.isArray(data)) {
    throw new Error('GitHub sent an answer that could not be read. Try again.');
  }

  return data
    .filter((repo) => repo && repo.fork !== true && repo.name?.toLowerCase() !== username.toLowerCase()) // that one is the profile page
    .map((repo) => ({
      name: repo.name || '',
      url: repo.html_url || '',
      description: repo.description || '',
      language: repo.language || '',
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stars: Number(repo.stargazers_count || 0)
    }));
};
