// Everything that works without AI: reading a job post, ranking repos,
// template drafts, and the checks every draft goes through.

export const WORD_LIMITS = { 'LinkedIn DM': 80, Email: 120 };

const words = (text) => (text || '').trim().split(/\s+/).filter(Boolean);

// --- Reading a job post ---

// Checked in order. Gigs often say "hiring", and job posts often mention a podcast or mentor.
const PURPOSES = [
  [/\b(freelance|freelancers?)\b/i, 'Freelance Project'],
  [/\b(hiring|interns?|internships?|vacancy|vacancies|job openings?)\b/i, 'Job / Internship'],
  [/\b(youtube|youtuber)\b/i, 'YouTube Collaboration'],
  [/\bpodcasts?\b/i, 'Podcast / Interview'],
  [/\b(research|phd|professor)\b/i, 'Research Opportunity'],
  [/\b(mentors?|mentorship)\b/i, 'Mentorship & Advice'],
  [/\b(job|full[- ]time|part[- ]time)\b/i, 'Job / Internship'],
  [/\bnetworking\b/i, 'Networking']
];

const SKILLS = [
  'React Native', 'React', 'Next.js', 'Node.js', 'TypeScript', 'JavaScript', 'HTML', 'CSS', 'Python', 'Java',
  'Kotlin', 'Swift', 'Golang', 'Rust', 'C++', 'PHP', 'Django', 'Flutter', 'SQL', 'Kafka', 'Docker', 'AWS', 'Figma',
  'machine learning', 'data analysis', 'data science', 'UI/UX design', 'video editing',
  'frontend', 'backend', 'full-stack'
];

const NOT_COMPANIES = new Set([
  'Bangalore', 'Bengaluru', 'Mumbai', 'Delhi', 'New', 'Gurgaon', 'Gurugram', 'Noida', 'Hyderabad', 'Pune', 'Chennai',
  'Kolkata', 'Ahmedabad', 'Jaipur', 'India', 'Remote', 'Our', 'The', 'Us', 'We'
]);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const firstSkillIn = (text) => SKILLS
  .map((skill) => ({ skill, at: text.search(new RegExp(`(?<![\\w.])${escapeRegExp(skill)}(?!\\w)`, 'i')) }))
  .filter(({ at }) => at >= 0)
  .sort((a, b) => a.at - b.at)[0]?.skill || '';

// An empty field is better than a wrong company, so this only accepts clear cases.
const companyIn = (text) => {
  const labelled = /\b(?:company|organi[sz]ation)[ \t]*:[ \t]*([^\n,;|]+)/i.exec(text);
  if (labelled) return labelled[1].trim();

  const name = '((?:(?!Pvt|Ltd|Inc)[A-Z][\\w&-]*[ \\t]*){1,3}(?:Pvt\\.?[ \\t]*)?(?:Ltd\\.?|Inc\\.?)?)';
  const mentions = text.matchAll(new RegExp(`(?<!\\b(?:[Bb]ook|[Ll]ive|[Aa]vailable|[Mm]eet|me|us)[ \\t]+)\\b(?:at|[Jj]oin)[ \\t]+${name}`, 'g'));
  for (const [, found] of mentions) {
    if (!NOT_COMPANIES.has(found.trim().split(/\s/)[0])) return found.trim();
  }
  return '';
};

const platformFor = (text) => {
  if (/\S+@\S+\.\w+|(?<!not )\be-?mail (us|me|your)\b/i.test(text)) return 'Email';
  if (/\blinkedin\b/i.test(text)) return 'LinkedIn DM';
  return '';
};

/** Fills only what the text really says; anything unknown stays empty. */
export const analyzeLocally = (text) => ({
  suggested_purpose: PURPOSES.find(([pattern]) => pattern.test(text))?.[1] || '',
  suggested_platform: platformFor(text),
  suggested_skill: firstSkillIn(text),
  recipient_company: companyIn(text)
});

// --- Ranking repos ---

const IGNORED = new Set(`
  a an and are as at be been by can do for from has have how if in into is it its like more most my no not of on or our
  so than that the their them they this to up us use used uses using was we what when who will with you your
  about across advice app apps application apply based best build building built candidate company create develop
  developer developers development engineer engineering experience features full good great help hiring intern interns
  internship job looking make manager new open opportunity platform product products project projects real role
  simple skills strong team time tool tools user users web website work working year years
`.trim().split(/\s+/));

const terms = (text) => (text || '').toLowerCase().split(/[^a-z0-9+#.]+/)
  .map((term) => term.replace(/^\.+|\.+$/g, ''))
  .filter((term) => term.length > 1 && !IGNORED.has(term));

/** Best match first. Ties keep GitHub's order, which is most recently updated. */
export const rankRepos = (repos, { skill, keywords = [], opportunityText }) => {
  const important = new Set([skill, ...keywords].flatMap(terms));
  const inPost = new Set(terms(opportunityText).filter((term) => !important.has(term)));

  return repos
    .map((repo) => {
      const has = new Set(terms([repo.name, repo.description, repo.language, ...repo.topics].join(' ')));
      const strong = [...important].filter((term) => has.has(term));
      const weak = [...inPost].filter((term) => has.has(term));
      const matched = [...strong, ...weak];
      return {
        ...repo,
        matches: strong.length > 0 || weak.length > 1,
        fit_score: strong.length * 3 + weak.length + Math.min(2, repo.stars) / 2,
        fit_reason: matched.length ? `Mentions ${matched.slice(0, 5).join(', ')}.` : 'Nothing matched, so this is a recent or starred project.'
      };
    })
    .sort((a, b) => b.fit_score - a.fit_score);
};

// --- Template drafts ---

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const endSentence = (text) => {
  const tidy = oneLine(text).replace(/([.!?])[.!?]+$/, '$1');
  return /[.!?]$/.test(tidy) ? tidy : `${tidy}.`;
};

const reasonFor = ({ purpose, recipientCompany: company, skill }) => ({
  'Job / Internship': `I'd like to be considered for a role at ${company}`,
  'YouTube Collaboration': `I'd like to make a video together with ${company}`,
  'Mentorship & Advice': `I'm trying to get better at ${skill} and would value your advice`,
  'Freelance Project': `I'd like to help ${company} with ${skill}`,
  'Podcast / Interview': `I have an episode idea for ${company}`,
  'Research Opportunity': `I'd like to help with your research at ${company}`,
  Networking: `I'd like to trade notes with someone at ${company}`
}[purpose] || `I'm writing about this: ${purpose}`);

const introFor = ({ senderName, degree, college }, withStudies) => {
  if (!withStudies || !(degree || college)) return `I'm ${senderName}.`;
  return `I'm ${senderName}, studying${degree ? ` ${degree}` : ''}${college ? ` at ${college}` : ''}.`;
};

const repoLine = (repo, withDescription) => {
  if (!repo) return '';
  const description = withDescription && repo.description ? ` (${oneLine(repo.description).replace(/\.$/, '')})` : '';
  return `${repo.matches ? "The closest thing I've built is" : 'Something I built recently is'} ${repo.name}${description}: ${repo.url}`;
};

// A colon works in front of whatever the user typed, a phrase or a full sentence.
const contextLine = (context) => (context ? `What caught my eye: ${endSentence(context)}` : '');

const subject = (text) => (words(text).length < 7 ? text : 'A short note for you');

const paragraphs = (...parts) => parts.filter(Boolean).join('\n\n');

export const draftLocally = (input) => {
  const { senderName, recipientName, recipientCompany: company, skill, platform, context } = input;
  const repo = input.rankedRepos[0];
  const reason = endSentence(reasonFor(input));
  const skillLine = reason.includes(skill) ? '' : endSentence(`I work mostly on ${skill}`);

  const layouts = {
    warm: (intro, project) => paragraphs(
      `Hi ${recipientName},`,
      [intro, reason, skillLine].filter(Boolean).join(' '),
      contextLine(context),
      project,
      'Would you be open to a quick reply if this sounds useful?',
      `Thanks,\n${senderName}`
    ),
    sharp: (intro, project) => paragraphs(
      `${recipientName},`,
      [introFor(input, false), reason, skillLine].filter(Boolean).join(' '),
      project,
      contextLine(context),
      'Could we do a 15-minute call this week?',
      senderName
    ),
    bold: (intro, project) => paragraphs(
      `${recipientName}, most cold messages want an hour of your time. This one needs a single line.`,
      [intro, reason].join(' '),
      contextLine(context),
      project,
      "Would you send a quick reply with the one thing you'd want to see from me?"
    )
  };

  // Too long? Drop the repo description first, then the studies.
  const fit = (layout) => {
    const attempts = [[true, true], [true, false], [false, false]]
      .map(([studies, description]) => layout(introFor(input, studies), repoLine(repo, description)));
    return attempts.find((message) => words(message).length <= WORD_LIMITS[platform]) || attempts.at(-1);
  };

  return {
    chosen_repo: repo ? { name: repo.name, reason: repo.fit_reason } : { name: '', reason: '' },
    versions: [
      {
        label: 'Warm & Human',
        subject: subject(`A note for ${company}`),
        message: fit(layouts.warm),
        why_it_works: 'Says who you are and why you are writing before it asks for anything.'
      },
      {
        label: 'Sharp & Professional',
        subject: subject(`${skill} work for ${company}`),
        message: fit(layouts.sharp),
        why_it_works: 'Starts with the reason and the proof, so it can be read in ten seconds.'
      },
      {
        label: 'Bold & Pattern-Interrupt',
        subject: subject(`One question for ${recipientName}`),
        message: fit(layouts.bold),
        why_it_works: 'Names the usual problem with cold messages, then asks for something tiny.'
      }
    ],
    follow_ups: [
      {
        label: 'Follow-up 1 (3 days)',
        message: `Hi ${recipientName}, checking that my last note didn't get buried. Would a quick reply be possible, even if it's a no?`
      },
      {
        label: 'Follow-up 2 (7 days)',
        message: `Hi ${recipientName}, last note from me. If someone else at ${company} is a better person to ask, could you point me to them?`
      }
    ],
    personalization_tips: [
      context ? 'Check that the detail you noticed is still current.' : `Fill in "Context clue" with one real thing you noticed about ${company}. It makes the biggest difference.`,
      repo ? `Open ${repo.name} on GitHub and make sure its README is ready for a visitor.` : 'Add your GitHub username so the message can point to real work.'
    ],
    avoid: [
      'Sending all three versions to the same person.',
      'Adding a second request. One small ask gets more answers.'
    ]
  };
};

// --- Checks ---

const BUZZWORDS = /\b(synergy|circle back|touch base|leverage|game-changer|reach out)\b/i;
const ASK = /\b(would you|could you|can you|could we|can we|open to|let me know|voice note|quick (?:call|chat|reply|response)|\d+[- ]min(?:ute)?s?)\b/i;

/** One sentence is one ask, however many hints it contains. */
export const countAsks = (message) => (message || '').split(/(?<=[.!?])\s+|\n+/).filter((sentence) => ASK.test(sentence)).length;

export const checkVersion = (version, platform) => {
  const issues = [];
  const message = version.message || '';
  const limit = WORD_LIMITS[platform];
  const asks = countAsks(message);

  if (platform === 'Email' && words(version.subject).length >= 7) issues.push('subject is 7 words or longer');
  if (words(message).length > limit) issues.push(`longer than ${limit} words`);
  if (/^\s*(I\b|My name is\b)/i.test(message)) issues.push('opens by talking about you');
  if (BUZZWORDS.test(`${version.subject} ${message}`)) issues.push('contains a buzzword');
  if (asks === 0) issues.push('has no clear ask');
  if (asks > 1) issues.push('asks for more than one thing');
  return issues;
};
