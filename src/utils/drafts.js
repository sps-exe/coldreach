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
  'Kolkata', 'Ahmedabad', 'Jaipur', 'India', 'Remote', 'Our', 'The', 'Us', 'We', 'I', 'My', 'You', 'Your', 'This', 'That',
  'It', 'He', 'She', 'They', 'Who', 'Someone', 'Everyone', 'Team', 'Company', 'Startup', 'Client', 'Role', 'Job', 'Position',
  'Night', 'HR', 'HSR', 'Immediately', 'Least', 'Present', 'First', 'Unstop'
]);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const skillsIn = (text) => SKILLS
  .map((skill) => ({ skill, at: text.search(new RegExp(`(?<![\\w.]|\\bno )${escapeRegExp(skill)}(?!\\w|[ \\t]+(?:engineers|developers|teams?)\\b)`, 'i')) }))
  .filter(({ at }) => at >= 0)
  .sort((a, b) => a.at - b.at)
  .map(({ skill }) => skill)
  .filter((skill, i, all) => !(skill === 'React' && all.includes('React Native')));

// Emoji decorate posts and do not belong in a message.
const plain = (text) => text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();

// An empty field is better than a wrong company, so this only accepts clear cases.
const companyIn = (text) => {
  const labelled = /\b(?:company|organi[sz]ation)(?:[ \t]+name)?[ \t]*:[ \t]*([^\n,;|]+)/i.exec(text);
  if (labelled) return plain(labelled[1]).split(/(?<!\b(?:Pvt|Co))\. /)[0].replace(/(?<!\b(?:Ltd|Inc|Pvt|Co))\.$/, '').trim();

  const name = '((?:(?!Pvt|Ltd|Inc)[A-Z][\\w&-]*(?![\\w&-])(?:\\.[a-z]+)?[ \\t]*){1,3}(?:Pvt\\.?[ \\t]*)?(?:Ltd\\.?|Inc\\.?)?)';
  const patterns = [
    `(?<!\\b(?:[Bb]ook|[Ll]ive|[Aa]vailable|[Mm]eet|me|us|[Aa]pply|[Rr]egister|CV|[Rr]esume|[Ee]xperience|[Ss]tationed|[Ll]ocated|[Bb]ased)[ \\t]+)\\b(?:[Aa]t|[Jj]oin)[ \\t]+${name}`,
    `\\b${name}(?:is|are)[ \\t]+(?:now[ \\t]+|currently[ \\t]+|actively[ \\t]+)?(?:hiring|looking|seeking|recruiting)\\b`,
    `^About[ \\t]+${name}$`
  ];
  for (const pattern of patterns) {
    for (const [, found] of text.matchAll(new RegExp(pattern, 'gm'))) {
      if (!NOT_COMPANIES.has(found.trim().split(/\s/)[0])) return found.trim();
    }
  }
  return '';
};

const platformFor = (text) => {
  if (/\S@\S+\.\w|(?<!not )\be-?mail (us|me|your)\b/i.test(text)) return 'Email';
  if (/\blinkedin\b/i.test(text)) return 'LinkedIn DM';
  return '';
};

const ROLE_NOUN = /^(interns?|internships?|engineers?|developers?|designers?|editors?|analysts?|writers?|marketers?|managers?|scientists?|researchers?|assistants?|associates?|trainees?|sde(-?[1-3])?)$/i;
const NOT_IN_ROLE = new Set(`
  a an the our your my for of as is are be we i you in on at to by with and or hiring hire seeking need needs needed looking wanted
  join new paid urgent urgently summer winter remote opportunity role position one two three someone some any good great talented
  passionate motivated experienced this that from
`.trim().split(/\s+/));

/** "We are hiring a Frontend Intern" gives "Frontend Intern". */
const roleIn = (text) => {
  const labelled = /\b(?:role|position|job title)[ \t]*:[ \t]*([^\n,;|(]+)/i.exec(text);
  if (labelled && words(labelled[1]).length <= 5) return plain(labelled[1]).replace(/[.!]+$/, '');

  let plainIntern = '';
  for (const line of text.split(/\n|(?<=[.!?])\s+/)) {
    const tokens = words(line);
    const bare = (i) => (tokens[i] || '').replace(/^[^\w]+|[^\w+]+$/g, '');
    const hiringLine = /\b(hiring|looking for|need|seeking)\b/i.test(line);
    for (let i = 0; i < tokens.length; i++) {
      if (!ROLE_NOUN.test(bare(i)) || /^['"‘“]/.test(tokens[i])) continue;
      let end = i;
      while (!/[^\w]$/.test(tokens[end]) && ROLE_NOUN.test(bare(end + 1))) end++;
      let start = i;
      while (start > 0 && i - start < 3 && /^[\w/+#.-]*[\w+#]$/.test(tokens[start - 1])
        && !/^\d/.test(tokens[start - 1]) && !NOT_IN_ROLE.has(tokens[start - 1].toLowerCase())) start--;

      const last = bare(end);
      const isIntern = /^intern/i.test(last);
      // "Work with senior engineers" describes colleagues, not the job.
      if (/s$/i.test(last) && !isIntern && !hiringLine) continue;
      const role = [...tokens.slice(start, end), last.replace(/^(intern)(?:ship)?s?$/i, '$1').replace(/(?<=\w{3})s$/i, '')]
        .join(' ').replace(/^[^\w]+/, '');
      if (start < end || /^sde/i.test(role)) return role;
      if (isIntern) plainIntern ||= role;
    }
  }
  return plainIntern;
};

/** One line about the work, quoted exactly as the post says it. */
const taskIn = (text) => {
  const underHeading = /^.*(?:responsibilit|what you(?:['’]ll| will) (?:do|work on)).*\n+[ \t]*[-*•–\d.)]*[ \t]*([^\n]+)/im.exec(text)?.[1];
  const promised = [...text.matchAll(/\b(You(?:['’]ll| will) (?!be paid|get|receive|earn|have|need|report|gain|love|join|learn|find)[^.\n;:!?]+)/gi)].map((match) => match[1]);
  for (const found of [...promised, underHeading]) {
    let line = words(found);
    if (line.length > 14) {
      const cut = line.slice(0, 14).findLastIndex((word, i) => i > 3 && (/,$/.test(word) || /^(and|that|while|which|so)$/i.test(line[i + 1])));
      line = cut < 0 ? [] : line.slice(0, cut + 1);
    }
    if (line.length >= 3) return line.join(' ').replace(/[\s,.;:]+$/, '');
  }
  return '';
};

const start = (text) => (text || '').slice(0, 20_000); // shortcut: only the first 20,000 letters are read, so a wrong paste cannot freeze the page

/** What the post itself says. Anything unknown stays empty. */
export const readPost = (post) => {
  const text = start(post);
  return { role: roleIn(text), task: taskIn(text), skills: skillsIn(text) };
};

// "Looking for a designer" is a job even when the post goes on to mention mentors or a podcast.
const purposeIn = (text) => {
  const [freelance, hiring, ...rest] = PURPOSES;
  const found = [freelance, hiring].find(([pattern]) => pattern.test(text));
  if (found) return found[1];
  if (/\b(looking for|seeking|need(s|ed)?)\b/i.test(text) && roleIn(text)) return 'Job / Internship';
  return rest.find(([pattern]) => pattern.test(text))?.[1] || '';
};

/** The skills are what the post asks for, never a claim about the sender. */
export const analyzeLocally = (post) => {
  const text = start(post);
  return {
    suggested_purpose: purposeIn(text),
    suggested_platform: platformFor(text),
    recipient_company: companyIn(text),
    repo_focus_keywords: skillsIn(text)
  };
};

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
  .map((term) => term.replace(/^\.+|\.+$/g, '').replace(/\.js$/, 'js')) // GitHub topics write nextjs
  .filter((term) => term.length > 1 && !IGNORED.has(term));

const repoTerms = (repo) => new Set(terms([repo.name, repo.description, repo.language, ...repo.topics].join(' ')));

/** Best match first. Ties keep GitHub's order, which is most recently updated. */
export const rankRepos = (repos, { skill, keywords = [], opportunityText }) => {
  const important = new Set([skill, ...keywords].flatMap(terms));
  const inPost = new Set(terms(opportunityText).filter((term) => !important.has(term)));

  return repos
    .map((repo) => {
      const has = repoTerms(repo);
      const strong = [...important].filter((term) => has.has(term));
      const weak = [...inPost].filter((term) => has.has(term));
      const matched = [...strong, ...weak];
      return {
        ...repo,
        strong,
        weak,
        matches: strong.length > 0 || weak.length > 1,
        fit_score: strong.length * 3 + weak.length + Math.min(2, repo.stars) / 2 + (repo.description ? 0.5 : 0),
        fit_reason: matched.length ? `Like the post, it mentions ${matched.slice(0, 5).join(', ')}.` : 'No project clearly matched, so this is a recent one.'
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
const paragraphs = (...parts) => parts.filter(Boolean).join('\n\n');
const lines = (...parts) => parts.filter(Boolean).join('\n');

const REASONS = {
  'Job / Internship': (at) => `I'd like to be considered for a role${at}`,
  'YouTube Collaboration': (at, who) => `I'd like to make a video together with ${who}`,
  'Mentorship & Advice': (at, who, skill) => `I'm trying to get better at ${skill || 'my work'} and would value your advice`,
  'Freelance Project': (at, who) => `I'd like to help ${who} with this project`,
  'Podcast / Interview': (at, who) => `I have an episode idea for ${who}`,
  'Research Opportunity': (at) => `I'd like to help with your research${at}`,
  Networking: (at) => `I'd like to trade notes with someone${at || ' in your field'}`
};

// Each purpose has a small ask for the friendly draft and a different one for the bold draft.
const ASKS = {
  'Job / Internship': ['Would you be open to telling me what you look for first in this role?', 'Could you send me one small task from this role and judge me on the result?'],
  'YouTube Collaboration': ['Would you be open to hearing one video idea?', 'Could you name one topic your viewers keep asking for?'],
  'Mentorship & Advice': ['Would you be open to telling me what to learn next?', 'Could you name the one skill I should work on first?'],
  'Freelance Project': ['Would you be open to telling me which part is most urgent?', 'Could you send me one small piece of the job to try first?'],
  'Podcast / Interview': ['Would you be open to hearing the idea?', 'Could you tell me what makes you say no to a guest?'],
  'Research Opportunity': ['Would you be open to telling me which skill matters most for this work?', 'Could you point me to the one paper I should read first?'],
  Networking: ['Would you be open to swapping a few notes?', 'Could you tell me one thing you wish more people asked you about?']
};
const OTHER_ASKS = ['Would you be open to a short reply if this sounds useful?', 'Could you reply with a yes or a no?'];

const WORK = ['Job / Internship', 'Freelance Project', 'Research Opportunity'];

// The first sentence, without emoji, so a long project tagline does not fill the message.
const describe = (repo) => {
  const [first] = oneLine((repo.description || '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '')).split(/(?<=[.!?])\s/);
  return first.replace(/\.$/, '');
};

export const draftLocally = (input) => {
  const { senderName, recipientName: person, recipientCompany: company, skill, platform, purpose, context, degree, college } = input;
  const { role, task: quote, skills } = readPost(input.opportunityText);
  // "frontend" in "Frontend Intern" is the job's name, not something to list as needed.
  const asked = skills.filter((skill) => !role.toLowerCase().includes(skill.toLowerCase()));
  const task = ASK.test(quote) || BUZZWORDS.test(quote) ? '' : quote; // our own checks would trip over it
  const repo = input.rankedRepos[0];
  const at = company ? ` at ${company}` : '';
  const isWork = WORK.includes(purpose);
  const reason = REASONS[purpose]?.(at, company || 'you', skill) || `I'm writing about this: ${purpose}`;
  const [friendlyAsk, boldAsk] = ASKS[purpose] || OTHER_ASKS;
  const studies = [degree, college && (degree ? `at ${college}` : college)].filter(Boolean).join(' ');
  const about = repo ? describe(repo) : '';
  const has = repo ? repoTerms(repo) : new Set();
  const shared = skills.filter((wanted) => terms(wanted).length && terms(wanted).every((term) => has.has(term)));

  const layouts = {
    // A letter: thanks, who I am, what caught my eye, one project, a question.
    friendly: (show) => paragraphs(
      `Hi ${person || 'there'},`,
      [
        isWork && role && `Thanks for posting the ${role} role${at}.`,
        `I'm ${senderName}${show.studies && studies ? `, studying ${degree ? '' : 'at '}${studies}` : ''}.`,
        endSentence(isWork && role ? "I'd like to be considered" : reason),
        skill && !reason.includes(skill) && endSentence(`I work mostly on ${skill}`)
      ].filter(Boolean).join(' '),
      context ? `What caught my eye: ${endSentence(context)}` : show.task && task && `Your post says: “${task}.”`,
      repo && lines(
        `${repo.matches ? 'The closest thing I have built is' : 'Something I built recently is'} ${repo.name}.${show.about && about ? ` ${about}.` : ''}`,
        repo.url
      ),
      friendlyAsk,
      `Thanks,\n${senderName}`
    ),
    // A fact sheet: no small talk, everything on its own line.
    direct: (show) => paragraphs(
      `${person ? `Hello ${person}` : 'Hello'},`,
      isWork && role && repo ? 'Here is what you need, next to what I have made.' : endSentence(reason),
      lines(
        isWork && role && `The role: ${role}${at}`,
        isWork && show.task && asked.length > 0 && `You need: ${asked.slice(0, 4).join(', ')}`,
        repo && `I built: ${repo.name}${show.about && about ? ` (${about})` : ''}`,
        repo && `See it: ${repo.url}`,
        shared.length > 0 && `It covers: ${shared.slice(0, 4).join(', ')}`,
        skill && `I work on: ${skill}`,
        context && `Why you: ${oneLine(context)}`
      ),
      'Could we do a 15-minute call this week?',
      lines(senderName, show.studies && studies)
    ),
    // Opens with the work itself and never introduces the sender.
    bold: (show) => paragraphs(
      `${person ? `${person}, ` : ''}${isWork ? 'skip my CV for a minute.' : 'this takes one line to answer.'}`.replace(/^./, (letter) => letter.toUpperCase()),
      repo && `${isWork ? 'Open this instead' : 'First, something I made'}: ${repo.url}\n${show.about && about ? `${about}.` : `It is my project ${repo.name}.`}`,
      [
        isWork && role ? `This is about the ${role} role${at}.` : endSentence(reason),
        context ? `I noticed this: ${endSentence(context)}` : isWork && show.task && task && `You wrote: “${task}.”`
      ].filter(Boolean).join(' '),
      boldAsk,
      senderName
    )
  };

  // Too long? Drop the studies first, then the project's description, then the post's details.
  const fit = (layout) => {
    const attempts = [
      { about: true, task: true, studies: true }, { about: true, task: true }, { task: true }, {}
    ].map(layout);
    return attempts.find((message) => words(message).length <= WORD_LIMITS[platform]) || attempts.at(-1);
  };
  const subject = (text, spare) => (words(text).length < 7 ? text : spare);

  return {
    chosen_repo: repo ? { name: repo.name, reason: repo.fit_reason } : { name: '', reason: '' },
    versions: [
      {
        label: 'Friendly',
        subject: subject(role && isWork ? `Your ${role} role${at}` : `A note${company ? ` for ${company}` : ' for you'}`, 'About your post'),
        message: fit(layouts.friendly),
        why_it_works: 'Reads like a letter from a person: thanks first, then one project, then a question that is easy to answer.'
      },
      {
        label: 'To the point',
        subject: subject(role && isWork ? `${role}: work you can open` : `${skill || 'A short idea'}${company ? ` for ${company}` : ''}`, 'A short, clear request'),
        message: fit(layouts.direct),
        why_it_works: 'Puts what they need next to what you made, so it can be checked in ten seconds.'
      },
      {
        label: 'Bold',
        subject: isWork ? 'Skip my CV for a minute' : 'One short question',
        message: fit(layouts.bold),
        why_it_works: 'Starts with your work instead of your introduction, and asks for something other people do not ask for.'
      }
    ],
    follow_ups: [
      {
        label: 'After 3 days',
        message: `Hi ${person || 'there'}, checking that my last note${isWork && role ? ` about the ${role} role` : ''} didn't get buried. Would a quick reply be possible, even if it's a no?`
      },
      {
        label: 'After 7 days',
        message: `Hi ${person || 'there'}, last note from me. If someone else${at} is a better person to ask, could you point me to them?`
      }
    ],
    personalization_tips: [
      context ? 'Check that the detail you noticed is still current.' : `Add one real thing you noticed about ${company || 'them'}, under “Add details”. It makes the biggest difference.`,
      ...(person ? [] : ['Find the name of a real person to write to. “Hi there” is easy to ignore.']),
      repo ? `Open ${repo.name} on GitHub and make sure its README is ready for a visitor.` : 'Add your GitHub username, so the message can point to real work.'
    ],
    avoid: [
      'Do not send all three to the same person.',
      'Do not add a second request. One small ask gets more answers.'
    ]
  };
};

// --- Showing how a message was made ---

/** Cuts a text into pieces and names the part of the job post each piece repeats. Earlier parts win. */
export const markParts = (text, parts) => {
  const known = parts.flatMap(({ name, values }) => values.filter(Boolean).map((value) => ({ name, value })));
  if (!known.length) return text ? [{ text }] : [];
  const anyOf = known.map(({ value }) => `(${words(value).map(escapeRegExp).join('\\s+')})`).join('|');
  const pieces = [];
  let at = 0;
  for (const { index, 0: match, ...groups } of text.matchAll(new RegExp(`(?<![\\w.])(?:${anyOf})(?!\\w)`, 'gi'))) {
    pieces.push({ text: text.slice(at, index) }, { text: match, name: known.find((_, i) => groups[i + 1]).name });
    at = index + match.length;
  }
  return [...pieces, { text: text.slice(at) }].filter((piece) => piece.text);
};

/** The kind of message most people send. Shown for comparison, never to be copied. */
export const typicalMessage = ({ senderName, college }) => ({
  subject: 'Application for an internship opportunity at your company',
  message: `I hope you are doing well. My name is ${senderName} and I am a passionate and hardworking student${college ? ` at ${college}` : ''}. I am writing to reach out about any opportunities at your esteemed organization. I am a quick learner and a team player with strong communication skills, and I have a keen interest in technology. I have worked on many projects during my studies and I am always eager to learn new things.

I believe I would be a great fit for your team, and that my skills would add value to your company. Please find my resume attached.

Could you tell me about any openings? Could we also have a quick call? Please let me know if you can refer me to someone.`
});

// --- Checks ---

const BUZZWORDS = /\b(synergy|circle back|touch base|leverage|game-changer|reach out)\b/i;
const ASK = /\b(would you|could you|can you|could we|can we|open to|let me know|voice note|quick (?:call|chat|reply|response)|\d+[- ]min(?:ute)?s?)\b/i;

export const countWords = (text) => words(text).length;

/** One sentence is one ask, however many hints it contains. */
export const countAsks = (message) => (message || '').split(/(?<=[.!?])\s+|\n+/).filter((sentence) => ASK.test(sentence)).length;

export const checkVersion = (version, platform) => {
  const issues = [];
  const message = version.message || '';
  const limit = WORD_LIMITS[platform];
  const asks = countAsks(message);

  if (/\[[^\]\n]{1,30}\]/.test(message)) issues.push('has a blank left to fill in');
  if (platform === 'Email' && words(version.subject).length >= 7) issues.push('subject is 7 words or longer');
  if (words(message).length > limit) issues.push(`longer than ${limit} words`);
  if (/^\s*(I\b|My name is\b)/i.test(message)) issues.push('opens by talking about you');
  const buzzword = BUZZWORDS.exec(`${version.subject} ${message}`);
  if (buzzword) issues.push(`contains the buzzword “${buzzword[0]}”`);
  if (asks === 0) issues.push('has no clear ask');
  if (asks > 1) issues.push('asks for more than one thing');
  return issues;
};
