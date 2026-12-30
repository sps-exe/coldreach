import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLocally, checkVersion, countAsks, countWords, draftLocally, markParts, rankRepos, readPost, typicalMessage } from '../src/utils/drafts.js';

const repo = (name, description = '', language = '', stars = 0) => ({ name, description, language, stars, topics: [], url: `https://github.com/me/${name}` });

const input = (changes = {}) => ({
  senderName: 'Asha Rao', degree: 'B.Tech CS & AI', college: 'Rishihood University', skill: 'React',
  recipientName: 'Priya', recipientTitle: '', recipientCompany: 'Razorpay', purpose: 'Job / Internship',
  platform: 'LinkedIn DM', context: '', extraNotes: '', rankedRepos: [], ...changes
});

test('reads a job post without guessing', () => {
  const result = analyzeLocally('We are hiring a frontend intern at Razorpay to work with our internal admin tools in React and Node.js.');
  assert.equal(result.suggested_purpose, 'Job / Internship');
  assert.equal(result.recipient_company, 'Razorpay');
  assert.deepEqual(result.repo_focus_keywords, ['frontend', 'React', 'Node.js']);
  assert.equal(result.suggested_platform, '', '"admin" is not a DM');

  const vague = analyzeLocally('Our internal collaboration platform handles reactions. Join our team!');
  assert.deepEqual([vague.suggested_purpose, vague.repo_focus_keywords, vague.recipient_company], ['', [], '']);
  assert.equal(analyzeLocally('Send it to jobs@acme.com').suggested_platform, 'Email');
});

test('ranks repos by whole words and says why', () => {
  const ranked = rankRepos([repo('reactions', 'Emoji picker'), repo('shop', 'Storefront in React', 'TypeScript')], { skill: 'React', opportunityText: '' });
  assert.equal(ranked[0].name, 'shop');
  assert.equal(ranked[0].fit_reason, 'Like the post, it mentions react.');
  assert.match(ranked[1].fit_reason, /No project clearly matched/);
  assert.equal(rankRepos([repo('new'), repo('old')], { skill: 'Rust', opportunityText: '' })[0].name, 'new', 'ties keep the most recent first');
});

test('counts one ask per sentence', () => {
  assert.equal(countAsks('Would you be open to a quick reply?'), 1);
  assert.equal(countAsks('Could we do a 15-minute call? Or would you send a voice note?'), 2);
  assert.equal(countAsks('I fixed the API calls.'), 0);
});

test('finds the problems it promises to find', () => {
  const issues = (message, subject = 'Hi') => checkVersion({ subject, message }, 'Email').join('; ');
  assert.match(issues('I am great. Would you reply?'), /opens by talking about you/);
  assert.match(issues('Hi, let us leverage this. Would you reply?'), /buzzword/);
  assert.match(issues('Hi there.'), /no clear ask/);
  assert.match(issues(`${'word '.repeat(121)} would you reply?`), /longer than 120/);
  assert.match(issues('Hi. Would you reply?', 'one two three four five six seven'), /subject/);
});

const POST = 'Razorpay is hiring a Frontend Intern. You will build dashboards that merchants use every day. Skills: React, TypeScript, CSS';

test('every template draft passes its own checks', () => {
  const project = repo('forge-os', 'A daily dashboard for engineers that tracks LeetCode, GitHub and streaks in one place, with reminders and reports.', 'TypeScript');
  const purposes = ['Job / Internship', 'YouTube Collaboration', 'Mentorship & Advice', 'Freelance Project', 'Podcast / Interview', 'Research Opportunity', 'Networking', 'a guest lecture'];
  for (const purpose of purposes) {
    for (const platform of ['LinkedIn DM', 'Email']) {
      for (const context of ['', 'your post on payment retries.']) {
        for (const [rankedRepos, opportunityText, recipientName] of [[[], '', 'Priya'], [[project], '', 'Priya'], [[project], POST, ''], [[], POST, '']]) {
          for (const version of draftLocally(input({ purpose, platform, context, rankedRepos, opportunityText, recipientName })).versions) {
            assert.deepEqual(checkVersion(version, platform), [], `${purpose}, ${platform}, ${version.label}:\n${version.message}`);
            assert.doesNotMatch(version.message, /undefined|\.\.|\bnull\b/);
          }
        }
      }
    }
  }
});

test('finds the company in ordinary posts, or leaves it empty', () => {
  const company = (text) => analyzeLocally(text).recipient_company;
  assert.equal(company('We are hiring at Razorpay\n\nResponsibilities:\nShip things'), 'Razorpay');
  assert.equal(company('Backend engineer at Bangalore office. Company: Freshworks'), 'Freshworks');
  assert.equal(company('Company: Zepto\nRole: SDE intern'), 'Zepto');
  assert.equal(company('Intern at Google India Pvt. Ltd. in Hyderabad'), 'Google India Pvt. Ltd.');
  assert.equal(company('Zepto is hiring!'), 'Zepto');
  assert.equal(company('Swiggy is looking for a Backend Intern.'), 'Swiggy');
  assert.equal(company('Media.net is currently hiring developers'), 'Media.net');
  assert.equal(company('About Zepto\nWe deliver groceries'), 'Zepto');
  for (const text of ['We are hiring', 'Our team is looking for you', 'About Us', 'Live at 5 PM IST at Mumbai', 'At Least 2 years experience', 'Book at Topmate']) assert.equal(company(text), '', text);
});

test('tells a job from a gig, a podcast or a PhD', () => {
  const purpose = (text) => analyzeLocally(text).suggested_purpose;
  assert.equal(purpose('Freelance video editor needed. This is not a full-time role.'), 'Freelance Project');
  assert.equal(purpose('Be a guest on our podcast and tell us how you left your job'), 'Podcast / Interview');
  assert.equal(purpose('Fully funded PhD position. No previous job experience needed.'), 'Research Opportunity');
  assert.equal(purpose('Hiring a video editor for our YouTube channel'), 'Job / Internship');
});

test('uses the words of the job post to pick a repo', () => {
  const repos = [repo('dotfiles', 'My config of choice'), repo('forge-os', 'Dashboard for LeetCode streaks')];
  const [best, other] = rankRepos(repos, { skill: 'Figma', opportunityText: 'Build a dashboard that tracks LeetCode streaks of our users' });
  assert.equal(best.name, 'forge-os');
  assert.equal(other.matches, false);
  const draft = draftLocally(input({ skill: 'Figma', rankedRepos: [other] }));
  assert.doesNotMatch(draft.versions[0].message, /closest thing/, 'an unrelated repo is not called the closest');
});

test('punctuates whatever the user typed', () => {
  const text = (changes) => draftLocally(input(changes)).versions.map((version) => version.message).join('\n');
  assert.doesNotMatch(text({ recipientCompany: 'Google India Pvt. Ltd.' }), /\.\./);
  assert.match(text({ context: 'how you use Kafka?' }), /how you use Kafka\?/);
  assert.match(text({ context: 'your post!!!' }), /your post!\n/);
  assert.match(text({ context: 'your talk\non caching' }), /your talk on caching\.\n/);
  assert.match(text({ purpose: 'a guest lecture' }), /I'm writing about this: a guest lecture\./);
});

test('reads the role, the work and the skills from a post', () => {
  assert.deepEqual(readPost(POST), {
    role: 'Frontend Intern', task: 'You will build dashboards that merchants use every day', skills: ['frontend', 'React', 'TypeScript', 'CSS']
  });
  const role = (text) => readPost(text).role;
  assert.equal(role('Internship Opportunity | Frontend Developer Intern'), 'Frontend Developer Intern');
  assert.equal(role("Looking for interns! Mail us with subject 'Intern'."), 'intern');
  assert.equal(role('Hiring backend developers'), 'backend developer');
  assert.equal(role('You will work with senior engineers.'), '', 'colleagues are not the role');
  assert.equal(readPost('Responsibilities:\n- Build APIs in Java\n- Mentor juniors').task, 'Build APIs in Java');
  assert.equal(readPost('You will get a stipend of 20k per month.').task, '', 'pay is not the work');
  assert.deepEqual(readPost('Work with backend engineers in React').skills, ['React']);
  assert.deepEqual(readPost('No Java please, we use Kotlin').skills, ['Kotlin']);
  assert.deepEqual(readPost(''), { role: '', task: '', skills: [] });
});

test('the three drafts open, read and ask differently, and use the post and the project', () => {
  const project = { ...repo('shop', 'Storefront in React', 'TypeScript'), matches: true };
  const drafts = draftLocally(input({ opportunityText: POST, rankedRepos: [project], skill: '' })).versions.map((version) => version.message);
  const distinct = (pick) => new Set(drafts.map(pick)).size;
  assert.equal(distinct((text) => text.split('\n\n')[1]), 3, 'openings');
  assert.equal(distinct((text) => text.split(/(?<=[.!?])\s+|\n+/).find((sentence) => countAsks(sentence))), 3, 'asks');
  for (const text of drafts) {
    assert.match(text, /Frontend Intern/);
    assert.match(text, /github\.com\/me\/shop/);
    assert.doesNotMatch(text, /I work/, 'skills in the post are not claimed for the sender');
  }
});

test('works without a company, a person or a project', () => {
  for (const { message } of draftLocally(input({ recipientName: '', recipientCompany: '', skill: '', opportunityText: '' })).versions) {
    assert.doesNotMatch(message, / at\b(?! Rishihood)|undefined|, ?,/);
  }
});

test('counts words like a person would', () => assert.equal(countWords(' one  two\nthree '), 3));

test('marks the same facts in the post and in the message', () => {
  const parts = [{ name: 'work', values: ['You will build a React app'] }, { name: 'skills', values: ['React', 'Java', 'C++'] }, { name: 'company', values: [''] }];
  const text = 'You will build\na React app. React, JavaScript, C++ (or java).';
  const pieces = markParts(text, parts);
  assert.equal(pieces.map((piece) => piece.text).join(''), text, 'no letter is lost');
  assert.deepEqual(pieces.filter((piece) => piece.name).map((piece) => piece.text), ['You will build\na React app', 'React', 'C++', 'java']);
  assert.deepEqual(markParts('', parts), []);
});

test('the typical message fails the checks our own drafts pass', () => {
  for (const platform of ['Email', 'LinkedIn DM']) {
    assert.ok(checkVersion(typicalMessage({ senderName: 'Asha', college: '' }), platform).length >= 4);
  }
});

test('shows which words gave a project its points', () => {
  const [best] = rankRepos([repo('shop', 'Storefront in React for merchants', 'CSS')], { skill: '', keywords: ['React', 'CSS'], opportunityText: 'React and CSS for merchants' });
  assert.deepEqual([best.strong, best.weak, best.fit_score], [['react', 'css'], ['merchants'], 7.5]);
});

test('a huge or odd paste does not freeze the page', () => {
  const started = performance.now();
  for (const text of ['A'.repeat(200_000), 'a@'.repeat(5_000), 'Aa '.repeat(60_000)]) analyzeLocally(text);
  assert.ok(performance.now() - started < 3_000);
});

test('real posts: purpose, company and blanks', () => {
  const read = (post) => analyzeLocally(post);
  for (const post of ['We are looking for an experienced Senior Software Engineer at Google who will mentor juniors.', 'We are seeking a podcast editor.', 'Looking for a video editor for my YouTube channel.'])
    assert.equal(read(post).suggested_purpose, 'Job / Internship', post);
  assert.equal(read('Looking for a mentor to guide me.').suggested_purpose, 'Mentorship & Advice');
  for (const post of ['Apply at Google Forms', 'Register at Unstop', 'Send your CV at HR Department', 'Shift starts 9 at Night', 'Join Immediately', 'Stationed at HSR Layout'])
    assert.equal(read(post).recipient_company, '', post);
  assert.equal(read('Company Name: Infosys Limited').recipient_company, 'Infosys Limited');
  assert.equal(read('Company: Zomato.').recipient_company, 'Zomato');
  assert.equal(read('Company: Acme Pvt. Ltd.').recipient_company, 'Acme Pvt. Ltd.');
  assert.equal(read('🏢 Company: Cred 💳').recipient_company, 'Cred');
  assert.equal(readPost('Role: UI/UX Designer 🎨').role, 'UI/UX Designer');
  assert.equal(read('At Amazon, we are growing the team.').recipient_company, 'Amazon');
  assert.ok(checkVersion({ message: 'Hi [Name], could you reply?' }, 'LinkedIn DM').includes('has a blank left to fill in'));
});
