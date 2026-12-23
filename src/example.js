// Made-up details for the "Try an example" button. Nothing here is looked up online.
export const EXAMPLE = {
  opportunityText: `Mango Ledger is hiring a Frontend Intern (remote, 3 months).

You will build simple dashboards that shop owners use every day.

Skills: React, JavaScript, CSS
Message us on LinkedIn with something you have made.`,
  senderName: 'Asha Rao',
  githubUsername: 'asha-example',
  recipientName: 'Priya',
  college: 'Example College',
  degree: 'Computer Science'
};

const repo = (name, description, language, topics = []) => ({ name, description, language, topics, stars: 0, url: `https://example.com/${name}` });

export const EXAMPLE_REPOS = [
  repo('weather-notes', 'Saves the weather next to each diary entry', 'Python'),
  repo('split-the-bill', 'Shows friends who owes what after a trip', 'JavaScript', ['react', 'css']),
  repo('bus-times', 'Texts you when the college bus is close', 'Python')
];
